const { Op } = require('sequelize');
const { Coupon, Booking, Homestay } = require('../models');
const { round2 } = require('../utils/bookingAmounts');

const COUNTED = ['confirmed', 'completed']; // bookings that "use" a coupon

const fail = (message) => {
  const err = new Error(message);
  err.statusCode = 400;
  throw err;
};

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/**
 * Checks a coupon code against a prospective booking and returns the
 * discount. Throws a 400 with a guest-friendly message when it can't be used.
 *
 * @param code           coupon code typed by the guest
 * @param homestay       Homestay instance (needs id + ownerId)
 * @param slots          [{ period: 'day' | 'night', price }], price per guest
 * @param guestCount     number of guests
 * @param totalAmount    full booking total (₹)
 * @param advanceAmount  online advance (₹) — the discount can't touch it
 * @param userId         logged-in guest (optional)
 * @param contactPhone   guest phone (+91…) for per-customer limits
 * @returns { coupon, discountAmount, fundedBy: 'platform' | 'owner' }
 */
const evaluateCoupon = async ({ code, homestay, slots, guestCount, totalAmount, advanceAmount, userId = null, contactPhone = null }) => {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) fail('Enter a coupon code.');

  const coupon = await Coupon.findOne({
    where: { code: normalized },
    include: [{ model: Homestay, as: 'homestays', attributes: ['id'], through: { attributes: [] } }],
  });
  if (!coupon || !coupon.isActive) fail('This coupon code is not valid.');

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) fail('This coupon is not active yet.');
  if (coupon.endsAt && coupon.endsAt < now) fail('This coupon has expired.');

  if (!coupon.appliesToAll && !coupon.homestays.some((h) => h.id === homestay.id)) {
    fail('This coupon cannot be used for this homestay.');
  }

  const eligible = slots.filter((s) => coupon.stayType === 'all' || s.period === coupon.stayType);
  if (eligible.length === 0) fail(`This coupon is only for ${coupon.stayType} stays.`);

  if (Number(coupon.minBookingAmount) > 0 && totalAmount < Number(coupon.minBookingAmount)) {
    fail(`This coupon needs a booking of at least ${inr(coupon.minBookingAmount)}.`);
  }

  if (coupon.totalUsageLimit) {
    const used = await Booking.count({ where: { couponId: coupon.id, status: COUNTED } });
    if (used >= coupon.totalUsageLimit) fail('This coupon has reached its usage limit.');
  }

  if (coupon.perCustomerLimit) {
    const who = [];
    if (userId) who.push({ guestId: userId });
    if (contactPhone) who.push({ contactPhone });
    if (who.length) {
      const usedByCustomer = await Booking.count({
        where: { couponId: coupon.id, status: COUNTED, [Op.or]: who },
      });
      if (usedByCustomer >= coupon.perCustomerLimit) fail('You have already used this coupon.');
    }
  }

  if (coupon.firstBookingsPerHomestay) {
    const onlineBookings = await Booking.count({
      where: { homestayId: homestay.id, source: 'online', status: COUNTED },
    });
    if (onlineBookings >= coupon.firstBookingsPerHomestay) {
      fail(`This offer is only for the first ${coupon.firstBookingsPerHomestay} online bookings of a homestay.`);
    }
  }

  // Discount amount, from the slots the coupon is for.
  const perSlotTotal = (priceOf) => round2(eligible.reduce((sum, s) => sum + priceOf(s) * guestCount, 0));
  const eligibleTotal = perSlotTotal((s) => s.price);
  const value = Number(coupon.value);
  let discount;
  if (coupon.discountType === 'per_person') discount = perSlotTotal((s) => Math.min(value, s.price));
  else if (coupon.discountType === 'percent') discount = (eligibleTotal * value) / 100;
  else discount = Math.min(value, eligibleTotal);
  if (coupon.discountType === 'percent' && coupon.maxDiscount !== null && coupon.maxDiscount !== undefined) {
    discount = Math.min(discount, Number(coupon.maxDiscount));
  }

  // It comes off the balance paid at the homestay, never the advance.
  const balance = Math.max(totalAmount - advanceAmount, 0);
  if (balance <= 0) fail('This booking has no balance left to discount.');
  discount = round2(Math.min(discount, balance));
  if (discount <= 0) fail('This coupon gives no discount on this booking.');

  // Who funds it in the owner payout. ('plan' only on rows not yet migrated.)
  const fundedBy = coupon.fundedBy === 'platform' ? 'platform' : 'owner';

  return { coupon, discountAmount: discount, fundedBy };
};

module.exports = { evaluateCoupon };
