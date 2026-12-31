const settingsService = require('./settingsService');
const { evaluateCoupon } = require('./couponService');
const discountService = require('./discountService');
const { todayIST, addDays } = require('../utils/dates');
const {
  round2,
  computePlatformFee,
  computeOwnerPayout,
} = require('../utils/bookingAmounts');

// Rejects dates in the past or beyond the booking window (Platform Settings).
const assertBookableDates = async (slots) => {
  const windowDays = await settingsService.get('bookingWindowDays');
  const earliest = todayIST();
  const latest = addDays(earliest, windowDays);
  const bad = slots.find((s) => s.date < earliest || s.date > latest);
  if (bad) {
    const err = new Error(
      bad.date < earliest
        ? `The date ${bad.date} is in the past.`
        : `Bookings can be made up to ${windowDays} days ahead.`
    );
    err.statusCode = 400;
    throw err;
  }
};

/**
 * Prices an online booking exactly as checkout will charge it.
 * Returns every amount stored on the booking.
 */
const quoteOnlineBooking = async ({ homestay, slots, guestCount, couponCode, userId, contactPhone }) => {
  const settings = await settingsService.getAll();
  // Owner and admin discounts replace the normal per-person price on the
  // dates they cover (lowest wins); the server is the only place that decides
  // what a guest is charged.
  const discounts = await discountService.loadForGuest(homestay.id);
  const totalAmount = discountService.computeTotal(slots, guestCount, homestay, discounts);
  // Kitchen use charge: quoted only (paid at the homestay, not in the total).
  const kitchen = discountService.resolveKitchen(homestay, discounts, slots);
  const platformDiscountIds = discountService.platformDiscountsUsed(slots, homestay, discounts, kitchen);
  const advanceAmount = round2(slots.length * settings.advancePerSlot);

  let coupon = null;
  let discountAmount = 0;
  let discountFundedBy = null;
  if (couponCode) {
    const result = await evaluateCoupon({
      code: couponCode,
      homestay,
      // What one guest pays for each slot, so a coupon can count day or night only.
      slots: slots.map((s) => ({
        period: s.period,
        price: discountService.resolvePrice(homestay, discounts, s.date, s.period).price,
      })),
      guestCount,
      totalAmount,
      advanceAmount,
      userId,
      contactPhone,
    });
    coupon = result.coupon;
    discountAmount = result.discountAmount;
    discountFundedBy = result.fundedBy;
  }

  const fee = computePlatformFee(advanceAmount, settings);
  const ownerPayoutAmount = computeOwnerPayout({
    advance: advanceAmount,
    totalFee: fee.totalFee,
    discountAmount,
    discountFundedBy,
  });

  return {
    totalAmount,
    advanceAmount,
    coupon,
    couponCode: coupon ? coupon.code : null,
    discountAmount,
    discountFundedBy,
    remainingAmount: round2(Math.max(totalAmount - discountAmount - advanceAmount, 0)),
    platformFee: fee.platformFee,
    platformFeeGst: fee.platformFeeGst,
    ownerPayoutAmount,
    kitchenCharge: kitchen ? kitchen.charge : null,
    kitchenChargeOriginal: kitchen ? kitchen.originalCharge : null,
    platformDiscountIds,
  };
};

module.exports = { quoteOnlineBooking, assertBookableDates };