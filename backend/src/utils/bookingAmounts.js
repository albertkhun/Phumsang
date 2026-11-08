// Total comes from the homestay's day/night prices (Booking only stores the advance).
// Remaining = what the guest pays the owner directly.
const computeBookingAmounts = (booking, homestay) => {
  const h = homestay || booking.homestay || {};
  const total = (booking.slots || []).reduce(
    (sum, s) => sum + Number(s.period === 'day' ? h.dayPrice : h.nightPrice || 0) || 0,
    0
  );
  const advance = Number(booking.advanceAmount) || 0;
  return {
    totalAmount: total,
    advancePaid: advance,
    remainingAmount: Math.max(total - advance, 0),
  };
};

module.exports = { computeBookingAmounts };