const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const { success, failure } = require('../utils/apiResponse');
const Booking = require('../models/Booking');
const Homestay = require('../models/Homestay');
const razorpayConfig = require('../config/razorpay');
const env = require('../config/env');
const generateBookingId = require('../utils/generateBookingId');
const slotService = require('../services/slotService');

const ADVANCE_PER_SLOT = Booking.ADVANCE_PER_SLOT;

// @route POST /api/bookings/initiate
// body: { homestayId, slots: [{date, period}], guestCount, contactPhone }
// @access Private (guest)
// Step 1: validate availability, create a Razorpay order, and a
// 'pending_payment' Booking record. Slots are NOT locked yet - they lock
// only on confirmed payment, to avoid holding inventory hostage on abandoned checkouts.
const initiateBooking = asyncHandler(async (req, res) => {
  const { homestayId, slots, guestCount, contactPhone } = req.body;

  if (!homestayId || !Array.isArray(slots) || slots.length === 0) {
    return failure(res, 400, 'homestayId and at least one slot are required.');
  }
  if (!guestCount || guestCount < 1) {
    return failure(res, 400, 'guestCount must be at least 1.');
  }
  if (!contactPhone) {
    return failure(res, 400, 'contactPhone is required.');
  }

  const homestay = await Homestay.findById(homestayId);
  if (!homestay || homestay.status !== 'active') {
    return failure(res, 404, 'Homestay not found.');
  }

  // Will throw a 409 if any requested slot is already taken.
  await slotService.assertSlotsAvailable(homestayId, slots);

  const advanceAmount = slots.length * ADVANCE_PER_SLOT;

  const razorpay = razorpayConfig.getRazorpay();
  const razorpayOrder = await razorpay.orders.create({
    amount: advanceAmount * 100, // paise
    currency: 'INR',
    receipt: `slk_${Date.now()}`,
  });

  const booking = await Booking.create({
    bookingId: generateBookingId(),
    guest: req.user._id,
    homestay: homestayId,
    slots,
    guestCount,
    advanceAmount,
    contactPhone,
    status: 'pending_payment',
    payment: {
      razorpayOrderId: razorpayOrder.id,
      status: 'pending',
    },
  });

  return success(res, 201, 'Booking initiated. Proceed to payment.', {
    booking,
    razorpayOrder,
    razorpayKeyId: env.razorpay.keyId,
  });
});

// @route POST /api/bookings/verify-payment
// body: { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// @access Private (guest)
// Step 2: verify Razorpay signature, lock the slots, confirm the booking.
// This is the ONLY place a booking becomes 'confirmed' - guaranteeing slots
// are never marked booked without a verified payment.
const verifyPayment = asyncHandler(async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const booking = await Booking.findOne({ bookingId }).populate('homestay');
  if (!booking) return failure(res, 404, 'Booking not found.');
  if (String(booking.guest) !== String(req.user._id)) {
    return failure(res, 403, 'This booking does not belong to you.');
  }
  if (booking.status !== 'pending_payment') {
    return failure(res, 409, `Booking is already ${booking.status}.`);
  }

  const expectedSignature = crypto
    .createHmac('sha256', env.razorpay.keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSignature !== razorpay_signature) {
    booking.payment.status = 'failed';
    await booking.save();
    return failure(res, 400, 'Payment verification failed.');
  }

  // Re-check availability right before locking, in case another guest
  // booked the same slot while this payment was in flight.
  try {
    await slotService.assertSlotsAvailable(booking.homestay._id, booking.slots);
  } catch (err) {
    booking.payment.status = 'refunded';
    booking.status = 'cancelled';
    await booking.save();
    return failure(res, 409, `${err.message} Your payment will be refunded.`);
  }

  await slotService.lockSlots(booking.homestay._id, booking.slots, booking._id, false);

  booking.payment.razorpayPaymentId = razorpay_payment_id;
  booking.payment.razorpaySignature = razorpay_signature;
  booking.payment.status = 'paid';
  booking.status = 'confirmed';
  await booking.save();

  return success(res, 200, 'Booking confirmed.', booking);
});

// @route GET /api/bookings/my/upcoming
// @access Private (guest)
const getMyUpcomingBookings = asyncHandler(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const bookings = await Booking.find({
    guest: req.user._id,
    status: 'confirmed',
    'slots.date': { $gte: today },
  })
    .populate('homestay', 'title address images')
    .sort({ createdAt: -1 });

  return success(res, 200, 'Upcoming bookings fetched.', bookings);
});

// @route GET /api/bookings/my/history
// @access Private (guest)
const getMyBookingHistory = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({
    guest: req.user._id,
    status: { $in: ['completed', 'cancelled'] },
  })
    .populate('homestay', 'title address images')
    .sort({ createdAt: -1 });

  return success(res, 200, 'Booking history fetched.', bookings);
});

// @route PATCH /api/bookings/:bookingId/cancel
// @access Private (guest - owner of the booking)
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingId: req.params.bookingId });
  if (!booking) return failure(res, 404, 'Booking not found.');
  if (String(booking.guest) !== String(req.user._id)) {
    return failure(res, 403, 'This booking does not belong to you.');
  }
  if (booking.status !== 'confirmed') {
    return failure(res, 409, `Cannot cancel a booking with status ${booking.status}.`);
  }

  await slotService.releaseSlots(booking.homestay, booking.slots);
  booking.status = 'cancelled';
  await booking.save();

  return success(res, 200, 'Booking cancelled.', booking);
});

module.exports = {
  initiateBooking,
  verifyPayment,
  getMyUpcomingBookings,
  getMyBookingHistory,
  cancelBooking,
};
