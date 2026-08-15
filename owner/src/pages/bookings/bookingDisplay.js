export const formatDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const bookingStatusStyles = {
  pending_payment: 'bg-accent-100 text-accent-600',
  confirmed: 'bg-lake-50 text-lake-700',
  completed: 'bg-ink-500/10 text-ink-700',
  cancelled: 'bg-red-50 text-red-600',
};

export const bookingStatusLabel = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const paymentStatusStyles = {
  paid: 'bg-lake-50 text-lake-700',
  pending: 'bg-accent-100 text-accent-600',
  failed: 'bg-red-50 text-red-600',
  refunded: 'bg-sand-200 text-ink-700',
};
