const asyncHandler = require('express-async-handler');
const { literal } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { Homestay, Booking, User } = require('../models');
const slotService = require('../services/slotService');
const notificationService = require('../services/notificationService');
const settingsService = require('../services/settingsService');
const { resolveStayTimes } = require('../utils/stayTimes');
const { normalizeSlots, include, idsWithSlotDate, idsWithSlotBetween, createBooking } = require('../services/bookingService');
const { normalizePhone } = require('../utils/phone');
const { findOwnedHomestay } = require('./slotController');
const { todayIST, addDays, startOfWeek, startOfMonth, endOfMonth } = require('../utils/dates');

const ownerHomestayIds = async (ownerId) =>
  (await Homestay.findAll({ where: { ownerId }, attributes: ['id'], raw: true })).map((h) => h.id);

// Earliest stay date of a booking, for ordering by when guests arrive.
const firstSlotDate = literal('(SELECT MIN(bs.date) FROM booking_slots bs WHERE bs.booking_id = `Booking`.`id`)');

const listIncludes = () => [include.slots, include.guest(), include.homestay(['id', 'title'])];

// @route GET /api/owner/dashboard
// @access Private (owner)
// Operational summary only - no revenue, per MVP spec.
const getOwnerDashboard = asyncHandler(async (req, res) => {
  const homestays = await Homestay.findAll({
    where: { ownerId: req.user.id },
    attributes: ['id', 'title', 'status'],
    order: [['createdAt', 'DESC']],
  });
  const homestayIds = homestays.map((h) => h.id);

  // "Today", this week (Sunday–Saturday) and this month, in India time.
  const today = todayIST();
  const weekStart = startOfWeek(today);
  const active = { homestayId: homestayIds, status: 'confirmed' };

  // The dashboard's "next 14 days" strip, so it needs no calendar request per
  // homestay. Starts a day early in case the browser's date is behind India's.
  const occupancyDates = Array.from({ length: 16 }, (_, i) => addDays(today, i - 1));

  const [monthlyBookings, weeklyBookings, todaysBookings, upcomingBookings, occupancy] = await Promise.all([
    Booking.count({ where: { ...active, id: idsWithSlotBetween(startOfMonth(today), endOfMonth(today)) } }),
    Booking.count({ where: { ...active, id: idsWithSlotBetween(weekStart, addDays(weekStart, 6)) } }),
    // Every stay that has a slot today — never truncated, so no arrival is missed.
    Booking.findAll({
      where: { ...active, id: idsWithSlotDate('=', today) },
      include: listIncludes(),
      order: [['createdAt', 'ASC']],
    }),
    // The next stays, soonest first.
    Booking.findAll({
      where: { ...active, id: idsWithSlotDate('>=', today) },
      include: listIncludes(),
      order: [[firstSlotDate, 'ASC'], ['createdAt', 'ASC']],
      limit: 10,
    }),
    slotService.getSlotsForHomestays(homestayIds, occupancyDates),
  ]);

  return success(res, 200, 'Dashboard summary fetched.', {
    today,
    activeHomestays: homestayIds.length,
    monthlyBookings,
    weeklyBookings,
    todaysEntries: todaysBookings.length,
    todaysBookings,
    upcomingBookings,
    homestays: homestays.map((h) => ({ _id: h.id, title: h.title, status: h.status })),
    // { [homestayId]: [{ date, day: { status, ... }, night: { status, ... } }] }
    occupancy,
  });
});

// @route GET /api/owner/bookings
// @access Private (owner)
// Active (confirmed, not yet completed/cancelled) bookings across all of the owner's homestays.
const getOwnerBookings = asyncHandler(async (req, res) => {
  const homestayIds = await ownerHomestayIds(req.user.id);
  const bookings = await Booking.findAll({
    where: { homestayId: homestayIds, status: 'confirmed' },
    include: listIncludes(),
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Bookings fetched.', bookings);
});

// @route GET /api/owner/bookings/history
// @access Private (owner)
const getOwnerBookingHistory = asyncHandler(async (req, res) => {
  const homestayIds = await ownerHomestayIds(req.user.id);
  const bookings = await Booking.findAll({
    where: { homestayId: homestayIds, status: ['completed', 'cancelled'] },
    include: listIncludes(),
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Booking history fetched.', bookings);
});

// @route GET /api/owner/bookings/:id   (:id = booking _id or public bookingId)
// @access Private (owner) — one booking at one of this owner's homestays
// One paid booking at one of this owner's homestays, by its _id or public
// bookingId. null when there is none.
const findOwnerBooking = async (ownerId, id) => {
  const homestayIds = await ownerHomestayIds(ownerId);
  return Booking.findOne({
    where: {
      homestayId: homestayIds,
      // Never show checkouts that were not paid.
      status: ['confirmed', 'completed', 'cancelled'],
      ...(/^[0-9a-f-]{36}$/i.test(id) ? { id } : { bookingId: id }),
    },
    include: listIncludes(),
  });
};

const getOwnerBookingById = asyncHandler(async (req, res) => {
  const booking = await findOwnerBooking(req.user.id, req.params.id);
  if (!booking) return failure(res, 404, 'Booking not found, or it does not belong to your account.');
  return success(res, 200, 'Booking fetched.', booking);
});

// @route POST /api/owner/bookings/:id/check-in   (:id = booking _id or public bookingId)
// @access Private (owner)
// The owner scanned the guest's ticket QR (or typed the booking ID) at
// arrival: checking in completes the stay. Allowed from the first stay date
// (India time) onward; earlier, nothing changes. Slots stay booked, as they
// do when the lifecycle job completes a stay.
// data: { result: 'checked_in' | 'already_completed' | 'too_early', opensOn?, booking }
const checkInOwnerBooking = asyncHandler(async (req, res) => {
  const id = String(req.params.id || '').trim();
  const booking = id ? await findOwnerBooking(req.user.id, id) : null;
  if (!booking) return failure(res, 404, 'No booking with this ID at your homestays.');
  if (booking.status === 'cancelled') return failure(res, 409, 'This booking was cancelled.');
  if (booking.status === 'completed') {
    return success(res, 200, 'This stay is already completed.', { result: 'already_completed', booking });
  }

  const opensOn = (booking.slots || []).map((s) => s.date).sort()[0];
  if (opensOn && opensOn > todayIST()) {
    return success(res, 200, 'Check-in opens on the stay date.', { result: 'too_early', opensOn, booking });
  }

  // The guest may be cancelling at this very moment: check again under the lock.
  const status = await slotService.withHomestayLock(booking.homestayId, async (t) => {
    const fresh = await Booking.findByPk(booking.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (fresh.status === 'confirmed') await fresh.update({ status: 'completed', checkedInAt: new Date() }, { transaction: t });
    else if (fresh.status !== 'completed') return fresh.status;
    return 'completed';
  });
  if (status !== 'completed') return failure(res, 409, `This booking was ${status}.`);
  await booking.reload();
  return success(res, 200, 'Guest checked in. Stay completed.', { result: 'checked_in', booking });
});

// @route GET /api/owner/customers
// @access Private (owner)
// Distinct customers who have booked this owner's homestays, with their
// booking count. Customers without an account are grouped by phone number;
// offline bookings without a phone number can't be told apart, so they are
// left out.
const getOwnerCustomerHistory = asyncHandler(async (req, res) => {
  const homestayIds = await ownerHomestayIds(req.user.id);
  const bookings = await Booking.findAll({
    where: { homestayId: homestayIds, status: ['confirmed', 'completed'] },
    attributes: ['id', 'guestId', 'guestName', 'contactPhone', 'createdAt'],
    include: [{ model: User, as: 'guest', attributes: ['id', 'fullName', 'phone'] }],
  });

  const byCustomer = new Map();
  for (const b of bookings) {
    if (!b.guestId && !b.contactPhone) continue;
    const key = b.guestId || `phone:${b.contactPhone}`;
    const entry = byCustomer.get(key) || {
      guestId: key,
      fullName: (b.guest && b.guest.fullName) || b.guestName,
      phone: (b.guest && b.guest.phone) || b.contactPhone,
      totalBookings: 0,
      lastBookingAt: b.createdAt,
    };
    entry.totalBookings += 1;
    if (b.createdAt > entry.lastBookingAt) entry.lastBookingAt = b.createdAt;
    byCustomer.set(key, entry);
  }

  const customers = [...byCustomer.values()].sort((a, b) => b.lastBookingAt - a.lastBookingAt);
  return success(res, 200, 'Customer history fetched.', customers);
});

// @route GET /api/owner/customers/:key/bookings
// key = customer account id, or "phone:+91XXXXXXXXXX" for customers without an account
// @access Private (owner) — one customer's bookings at this owner's homestays
const getOwnerCustomerBookings = asyncHandler(async (req, res) => {
  const key = decodeURIComponent(req.params.key);
  const homestayIds = await ownerHomestayIds(req.user.id);
  // Only real bookings — not abandoned or unpaid online checkouts.
  const where = { homestayId: homestayIds, status: ['confirmed', 'completed', 'cancelled'] };
  if (key === 'phone:') return failure(res, 404, 'Customer not found.');
  if (key.startsWith('phone:')) {
    where.contactPhone = key.slice(6);
    where.guestId = null;
  } else {
    where.guestId = key;
  }
  const bookings = await Booking.findAll({ where, include: listIncludes(), order: [['createdAt', 'DESC']] });
  if (bookings.length === 0) return failure(res, 404, 'Customer not found.');
  const latest = bookings[0];
  return success(res, 200, 'Customer bookings fetched.', {
    customer: {
      key,
      fullName: (latest.guest && latest.guest.fullName) || latest.guestName,
      phone: (latest.guest && latest.guest.phone) || latest.contactPhone,
      hasAccount: !!latest.guestId,
    },
    bookings,
  });
});

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

// @route POST /api/owner/homestays/:id/offline-bookings
// body: { slots: [{date, period}], guestName, contactPhone, guestCount, totalAmount, advanceAmount, channel }
// @access Private (owner)
// Records a booking taken outside Phumsang (phone / WhatsApp / walk-in).
// It is confirmed immediately, occupies the calendar, and alerts admins as
// an Offline Booking with the payment details the owner entered. No PayU.
// Only the slots are required. Left out: the name is saved as "Guest", the
// phone as '', guests and channel as null, and the total as the advance (0
// without one).
const createOfflineBooking = asyncHandler(async (req, res) => {
  const slots = normalizeSlots(req.body.slots);
  const guestName = String(req.body.guestName || '').trim() || 'Guest';
  const contactPhone = isBlank(req.body.contactPhone) ? '' : normalizePhone(req.body.contactPhone);
  const guestCount = isBlank(req.body.guestCount) ? null : Number(req.body.guestCount);
  const advanceAmount = isBlank(req.body.advanceAmount) ? 0 : Number(req.body.advanceAmount);
  const totalAmount = isBlank(req.body.totalAmount) ? advanceAmount : Number(req.body.totalAmount);
  const channel = req.body.channel || null;
  if (channel && !['phone', 'whatsapp', 'walk_in', 'instagram', 'other'].includes(channel)) {
    return failure(res, 400, 'Choose how the booking was received.');
  }

  if (!slots) return failure(res, 400, 'Select at least one valid date and period.');
  if (contactPhone === null) return failure(res, 400, 'Enter a valid 10-digit mobile number.');
  if (guestCount !== null && (!Number.isInteger(guestCount) || guestCount < 1)) return failure(res, 400, 'Number of guests must be at least 1.');
  if (!Number.isFinite(totalAmount) || totalAmount < 0) return failure(res, 400, 'Total amount must be 0 or more.');
  if (!Number.isFinite(advanceAmount) || advanceAmount < 0) return failure(res, 400, 'Advance amount must be 0 or more.');
  if (advanceAmount > totalAmount) return failure(res, 400, 'Advance cannot be more than the total amount.');

  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;

  const stayTimes = resolveStayTimes(homestay, await settingsService.getAll());
  const booking = await slotService.withHomestayLock(homestay.id, async (t) => {
    await slotService.assertSlotsAvailable(homestay.id, slots, { transaction: t });
    const created = await createBooking(
      {
        guestId: null,
        guestName,
        contactPhone,
        homestayId: homestay.id,
        guestCount,
        source: 'offline',
        channel,
        totalAmount,
        advanceAmount,
        stayTimes,
        paymentStatus: 'offline',
        status: 'confirmed',
        confirmedAt: new Date(),
      },
      slots,
      { transaction: t }
    );
    await slotService.lockSlots(homestay.id, slots, created.id, true, { transaction: t });
    return created;
  });

  booking.setDataValue('homestay', homestay);
  booking.homestay = homestay;

  Promise.resolve()
    .then(() => notificationService.notifyBookingConfirmed(booking))
    .catch((err) => console.error('[Notify] offline booking failed:', err));

  const calendar = await slotService.getSlotsForRange(homestay.id, [...new Set(slots.map((s) => s.date))]);

  return success(res, 201, 'Offline booking saved.', {
    booking: { ...booking.toJSON(), homestay: { _id: homestay.id, title: homestay.title } },
    slots: calendar,
  });
});

module.exports = {
  getOwnerDashboard,
  getOwnerBookings,
  getOwnerBookingHistory,
  getOwnerBookingById,
  checkInOwnerBooking,
  getOwnerCustomerHistory,
  getOwnerCustomerBookings,
  createOfflineBooking,
};
