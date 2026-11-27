// All booking money maths lives here: checkout, alerts, admin/owner screens
// and reports use the same rules.
//
//   Total booking amount  = per-person price × guests, for each slot
//   Advance               = advance per slot × slots → paid online to PhumdhiX
//   Coupon discount       → comes off the balance paid at the homestay, never
//                           the advance (capped at that balance)
//   Remaining             = total − discount − advance → paid to the owner
//                           directly at the homestay
//   Platform fee          = (fixed ₹ + % of advance) + GST on that, kept by PhumdhiX
//   Owner payout          = advance − platform fee (incl. GST)
//                           + discount when PhumdhiX funds the coupon
//                           → transferred to the owner manually by PhumdhiX
//
// So the owner ends up with: total − fee (PhumdhiX-funded coupon) or
// total − discount − fee (owner-funded coupon).
//
// Platform commission/GST and owner settlement stay separate from the
// customer's total booking amount.

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const unitPrice = (homestay, period) =>
  Number(period === 'day' ? homestay.dayPrice : homestay.nightPrice) || 0;

// Prices are per person, per slot (day or night) — the same calculation the
// guest sees at checkout.
const computeTotalAmount = (slots, guestCount, homestay) =>
  round2(
    (slots || []).reduce((sum, s) => sum + unitPrice(homestay || {}, s.period) * (Number(guestCount) || 0), 0)
  );

// Platform fee on the online advance. settings: { platformFeeFixed, platformFeePercent, gstPercent }
const computePlatformFee = (advance, settings) => {
  if (!(Number(advance) > 0)) return { platformFee: 0, platformFeeGst: 0, totalFee: 0 };
  const base = Number(settings.platformFeeFixed) + (Number(advance) * Number(settings.platformFeePercent)) / 100;
  const platformFee = round2(base);
  const platformFeeGst = round2((base * Number(settings.gstPercent)) / 100);
  return { platformFee, platformFeeGst, totalFee: round2(platformFee + platformFeeGst) };
};

// What PhumdhiX transfers to the owner for an online booking.
const computeOwnerPayout = ({ advance, totalFee, discountAmount = 0, discountFundedBy = null }) =>
  Math.max(round2(Number(advance) - Number(totalFee) + (discountFundedBy === 'platform' ? Number(discountAmount) : 0)), 0);

// Breakdown for display. Works on Booking instances or their JSON.
const computeBookingAmounts = (booking, homestay) => {
  const total =
    booking.totalAmount !== undefined && booking.totalAmount !== null
      ? Number(booking.totalAmount)
      : computeTotalAmount(booking.slots, booking.guestCount, homestay || booking.homestay);
  const advance = Number(booking.advanceAmount) || 0;
  const discount = Number(booking.discountAmount) || 0;
  const fee = round2((Number(booking.platformFee) || 0) + (Number(booking.platformFeeGst) || 0));
  // Instances expose the columns directly; API JSON nests them under
  // `coupon` and `payout`.
  const coupon = booking.coupon && typeof booking.coupon === 'object' ? booking.coupon : {};
  const payout = booking.payout && typeof booking.payout === 'object' ? booking.payout : {};
  return {
    totalAmount: total,
    discountAmount: discount,
    discountFundedBy: booking.discountFundedBy || coupon.fundedBy || null,
    couponCode: booking.couponCode || coupon.code || null,
    payableAmount: round2(Math.max(total - discount, 0)),
    advancePaid: advance,
    remainingAmount: round2(Math.max(total - discount - advance, 0)),
    platformFee: fee,
    ownerPayout: Number(booking.ownerPayoutAmount !== undefined ? booking.ownerPayoutAmount : payout.amount) || 0,
  };
};

const addDays = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Check-in / check-out and stay type from a booking's slots.
// A night stay checks out the next morning; a single day stay has no
// separate check-out date (null).
const summarizeStay = (slots = []) => {
  const sorted = [...slots].sort((a, b) =>
    a.date === b.date ? (a.period === 'day' ? -1 : 1) : a.date < b.date ? -1 : 1
  );
  if (sorted.length === 0) return { checkIn: null, checkOut: null, stayType: null };

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const periods = new Set(sorted.map((s) => s.period));

  let checkOut = null;
  if (last.period === 'night') checkOut = addDays(last.date, 1);
  else if (last.date !== first.date) checkOut = last.date;

  const stayType =
    periods.size === 2 ? 'Day + Night Stay' : periods.has('night') ? 'Night Stay' : 'Day Stay';

  return { checkIn: first.date, checkOut, stayType };
};

module.exports = {
  round2,
  computeTotalAmount,
  computePlatformFee,
  computeOwnerPayout,
  computeBookingAmounts,
  summarizeStay,
};
