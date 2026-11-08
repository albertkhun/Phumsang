const Notification = require('../models/Notification');
const User = require('../models/User');
const realtime = require('./realtime');
const { NOTIFICATION_ROLES } = require('../config/notifications');
const { computeBookingAmounts } = require('../utils/bookingAmounts');

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// ── Recipient resolvers: who should get an event. Add one per audience. ─────
const recipientsFor = {
  admins: async () =>
    NOTIFICATION_ROLES.includes('admin')
      ? User.find({ role: 'admin', isActive: true }).select('_id role')
      : [],
  // Future (Owner Portal): owner of a homestay.
  // owner: async (ownerId) => NOTIFICATION_ROLES.includes('owner') ? User.find({ _id: ownerId, role: 'owner', isActive: true }).select('_id role') : [],
};

/**
 * Generic, role-agnostic dispatcher.
 * Creates one notification per recipient (skipping duplicates via the unique
 * {recipient, dedupeKey} index) and pushes it over the socket in real time.
 */
const notify = async ({ recipients, type, title, message, data, entity, dedupeKey }) => {
  const created = [];
  for (const r of recipients) {
    try {
      const doc = await Notification.create({
        recipient: r._id,
        recipientRole: r.role,
        type,
        title,
        message,
        data,
        entity,
        dedupeKey,
      });
      const unreadCount = await Notification.countDocuments({ recipient: r._id, readAt: null });
      realtime.emitToUser(r._id, 'notification:new', { notification: JSON.parse(JSON.stringify(doc)), unreadCount });
      created.push(doc);
    } catch (err) {
      if (err && err.code === 11000) continue; // duplicate event → already notified
      console.error('[Notify] Failed for recipient', String(r._id), err);
    }
  }
  return created;
};

// ── Event: booking confirmed after verified PayU payment ────────────────────
// `booking.homestay` must be populated.
const notifyBookingConfirmed = async (booking) => {
  const guest = await User.findById(booking.guest).select('fullName phone');
  const amounts = computeBookingAmounts(booking, booking.homestay);
  const customerName = (guest && guest.fullName) || 'Guest';
  const phone = booking.contactPhone || (guest && guest.phone) || '';
  const homestayName = (booking.homestay && booking.homestay.title) || 'Homestay';

  return notify({
    recipients: await recipientsFor.admins(),
    type: 'booking.confirmed',
    title: 'New booking confirmed',
    message: `${customerName} booked ${homestayName} (${booking.bookingId}). Advance ${inr(
      amounts.advancePaid
    )} paid, ${inr(amounts.remainingAmount)} due to owner.`,
    data: {
      bookingId: booking.bookingId,
      customerName,
      phone,
      homestayName,
      ...amounts,
    },
    entity: { kind: 'booking', id: booking.bookingId },
    dedupeKey: `booking.confirmed:${booking.bookingId}`,
  });
};

module.exports = { notify, notifyBookingConfirmed, recipientsFor };