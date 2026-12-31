export { inr, guestsText } from '../../utils/format';

export const formatDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatShortDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// First–last date of a booking's slots, e.g. "12 Dec – 14 Dec".
export const slotRange = (slots = []) => {
  const dates = slots.map((s) => s.date).sort();
  if (dates.length === 0) return '—';
  const first = formatShortDate(dates[0]);
  const last = formatShortDate(dates[dates.length - 1]);
  return first === last ? first : `${first} – ${last}`;
};

// What the guest still pays at the homestay: total − coupon − advance.
// null for bookings without a recorded total.
export const amountToCollect = (booking) =>
  booking?.totalAmount != null
    ? Math.max(booking.totalAmount - (booking.discountAmount || 0) - (booking.advanceAmount || 0), 0)
    : null;

// "1 night", "2 days", "1 day + 1 night"
export const slotSummary = (slots = []) => {
  const days = slots.filter((s) => s.period === 'day').length;
  const nights = slots.filter((s) => s.period === 'night').length;
  const part = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [days && part(days, 'day'), nights && part(nights, 'night')].filter(Boolean).join(' + ') || '—';
};

export const bookingStatusTone = {
  pending_payment: 'amber',
  confirmed: 'teal',
  completed: 'neutral',
  cancelled: 'red',
  expired: 'neutral',
};

export const bookingStatusLabel = {
  pending_payment: 'Pending payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

export const paymentStatusTone = {
  paid: 'teal',
  pending: 'amber',
  failed: 'red',
  refunded: 'neutral',
  refund_due: 'red',
  offline: 'neutral',
};

export const paymentStatusLabel = (status) =>
  ({ paid: 'Paid', pending: 'Pending', failed: 'Failed', refunded: 'Refunded', refund_due: 'Refund due', offline: 'Offline' }[status] || 'Unpaid');
