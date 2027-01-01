// How each state is worded and coloured, in one place.
// Tones: ok, warn (someone should act), bad, mute (closed or inactive).

export const BOOKING_STATUS = {
  confirmed: { tone: 'ok', label: 'Confirmed' },
  completed: { tone: 'mute', label: 'Completed' },
  cancelled: { tone: 'bad', label: 'Cancelled' },
  pending_payment: { tone: 'warn', label: 'Pending payment' },
  expired: { tone: 'mute', label: 'Expired' },
};

export const APPLICATION_STATUS = {
  pending: { tone: 'warn', label: 'Pending' },
  approved: { tone: 'ok', label: 'Approved' },
  rejected: { tone: 'mute', label: 'Rejected' },
};

export const PAYMENT_STATUS = {
  paid: { tone: 'ok', label: 'Paid' },
  pending: { tone: 'warn', label: 'Pending' },
  failed: { tone: 'mute', label: 'Failed' },
  cancelled: { tone: 'mute', label: 'Cancelled' },
  refund_due: { tone: 'bad', label: 'Refund due' },
  refunded: { tone: 'mute', label: 'Refunded' },
  offline: { tone: 'ink', label: 'Collected by owner' },
};

export const PLAN_STATUS = {
  active: { tone: 'ok', label: 'Active' },
  pending_payment: { tone: 'warn', label: 'Pending payment' },
  failed: { tone: 'mute', label: 'Failed' },
  cancelled: { tone: 'mute', label: 'Cancelled' },
};

export const LISTING_STATUS = {
  active: { tone: 'ok', label: 'Active' },
  inactive: { tone: 'mute', label: 'Inactive' },
};

export const statusOf = (map, key) => map[key] || { tone: 'ink', label: String(key || '').replace(/_/g, ' ') };
