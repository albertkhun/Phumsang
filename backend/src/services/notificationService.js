const { UniqueConstraintError } = require('sequelize');
const { Notification, User, Homestay } = require('../models');
const realtime = require('./realtime');
const pushService = require('./pushService');
const { NOTIFICATION_ROLES, PUSH_ROLES } = require('../config/notifications');
const { computeBookingAmounts, summarizeStay } = require('../utils/bookingAmounts');

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const fmtDate = (d) =>
  d
    ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : null;

// ── Recipient resolvers: who should get an event ───────────────────────────
const recipientsFor = {
  admins: async () =>
    NOTIFICATION_ROLES.includes('admin')
      ? User.findAll({ where: { role: 'admin', isActive: true }, attributes: ['id', 'role'] })
      : [],
  // The owner of a homestay (only once their account is an approved owner).
  owner: async (ownerId) =>
    ownerId && NOTIFICATION_ROLES.includes('owner')
      ? User.findAll({
          where: { id: ownerId, role: 'owner', isApprovedOwner: true, isActive: true },
          attributes: ['id', 'role'],
        })
      : [],
  // Customer notifications (enable by adding 'guest' to NOTIFICATION_ROLES).
  guest: async (userId) =>
    userId && NOTIFICATION_ROLES.includes('guest')
      ? User.findAll({ where: { id: userId, isActive: true }, attributes: ['id', 'role'] })
      : [],
};

/**
 * Generic, role-agnostic dispatcher.
 * Saves one notification per recipient (so it's there when they come back
 * online), skipping duplicates via the unique (recipient, dedupeKey) index,
 * then pushes it over the socket in real time and, for PUSH_ROLES, as a
 * Web Push system notification to every device that enabled alerts.
 */
const notify = async ({ recipients, type, title, message, data, entity, dedupeKey }) => {
  const created = [];
  for (const r of recipients) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const doc = await Notification.create({
        recipientId: r.id,
        recipientRole: r.role,
        type,
        title,
        message,
        data,
        entityKind: entity?.kind,
        entityId: entity?.id,
        dedupeKey,
      });
      // eslint-disable-next-line no-await-in-loop
      const unreadCount = await Notification.count({ where: { recipientId: r.id, readAt: null } });
      realtime.emitToUser(r.id, 'notification:new', { notification: doc.toJSON(), unreadCount });
      // System notification on the recipient's phones/laptops (fire and forget).
      if (PUSH_ROLES.includes(r.role)) {
        pushService.sendNotification(doc).catch((err) => console.error('[push] Failed', err));
      }
      created.push(doc);
    } catch (err) {
      if (err instanceof UniqueConstraintError) continue; // duplicate event → already notified
      console.error('[Notify] Failed for recipient', String(r.id), err);
    }
  }
  return created;
};

// ── Bookings ───────────────────────────────────────────────────────────────

const loadHomestay = async (booking) =>
  booking.homestay && booking.homestay.ownerId !== undefined
    ? booking.homestay
    : Homestay.findByPk(booking.homestayId, { attributes: ['id', 'title', 'ownerId', 'dayPrice', 'nightPrice'] });

// Snapshot of everything needed to act on a booking.
const bookingAlertData = async (booking, homestay) => {
  const guest = booking.guestId ? await User.findByPk(booking.guestId, { attributes: ['fullName', 'phone'] }) : null;
  const slots = (booking.slots || []).map((s) => ({ date: s.date, period: s.period }));
  const a = computeBookingAmounts(booking, homestay);

  return {
    bookingId: booking.bookingId,
    source: booking.source || 'online',
    channel: booking.channel || null,
    customerName: booking.guestName || (guest && guest.fullName) || 'Guest',
    phone: booking.contactPhone || (guest && guest.phone) || '',
    homestayName: (homestay && homestay.title) || 'Homestay',
    ...summarizeStay(slots),
    slots,
    guestCount: booking.guestCount,
    totalAmount: a.totalAmount,
    discountAmount: a.discountAmount,
    couponCode: a.couponCode,
    advancePaid: a.advancePaid,
    remainingAmount: a.remainingAmount,
    confirmedAt: (booking.confirmedAt || new Date()).toISOString(),
  };
};

const stayText = (d) =>
  `${d.stayType}, ${d.checkOut ? `${fmtDate(d.checkIn)} → ${fmtDate(d.checkOut)}` : fmtDate(d.checkIn)}` +
  (d.guestCount ? `, ${d.guestCount} guest${d.guestCount === 1 ? '' : 's'}` : '');

// The phone and guest count may be missing on offline bookings.
const whoText = (d) => (d.phone ? `${d.customerName} (${d.phone})` : d.customerName);

// Booking confirmed. Online: call only after the PayU callback has been
// verified and the booking saved as confirmed (this is also the "advance
// payment successful" alert). Offline: after the owner's entry is saved.
// `booking.slots` must be loaded. Safe to call repeatedly.
const notifyBookingConfirmed = async (booking) => {
  const homestay = await loadHomestay(booking);
  const d = await bookingAlertData(booking, homestay);
  const offline = d.source === 'offline';

  const message =
    `${whoText(d)} · ${d.homestayName} · ${stayText(d)}. ` +
    `Total ${inr(d.totalAmount)}${d.discountAmount ? `, coupon −${inr(d.discountAmount)}` : ''}, ` +
    `advance ${inr(d.advancePaid)} ${offline ? 'received by owner' : 'paid online'}, ` +
    `${inr(d.remainingAmount)} payable to owner.`;

  const base = {
    type: 'booking.confirmed',
    message,
    data: d,
    entity: { kind: 'booking', id: d.bookingId },
    // One alert per booking per person, however many times PayU retries.
    dedupeKey: `booking.confirmed:${d.bookingId}`,
  };

  const created = await notify({
    ...base,
    recipients: await recipientsFor.admins(),
    title: offline ? 'Offline booking added' : 'New booking confirmed',
  });
  // Owners hear about online bookings of their homestay (they entered offline ones themselves).
  if (!offline && homestay) {
    created.push(
      ...(await notify({ ...base, recipients: await recipientsFor.owner(homestay.ownerId), title: 'New online booking' }))
    );
  }
  return created;
};

// Booking cancelled by the guest, or an owner's offline booking cancelled
// from the calendar. `by`: 'guest' | 'owner' | 'admin'.
const notifyBookingCancelled = async (booking, by = 'guest') => {
  const homestay = await loadHomestay(booking);
  const d = await bookingAlertData(booking, homestay);
  const who = { guest: 'the guest', owner: 'the owner', admin: 'an admin' }[by] || by;
  const base = {
    type: 'booking.cancelled',
    title: 'Booking cancelled',
    message: `${d.bookingId} · ${whoText(d)} · ${d.homestayName} · ${stayText(d)} — cancelled by ${who}.`,
    data: { ...d, cancelledBy: by },
    entity: { kind: 'booking', id: d.bookingId },
    dedupeKey: `booking.cancelled:${d.bookingId}`,
  };
  const created = await notify({ ...base, recipients: await recipientsFor.admins() });
  if (by !== 'owner' && homestay) {
    created.push(...(await notify({ ...base, recipients: await recipientsFor.owner(homestay.ownerId) })));
  }
  return created;
};

// PayU took the guest's money but the booking could not be confirmed, so an
// admin has to refund it in PayU. Admins only. Safe to call repeatedly.
const REFUND_REASONS = {
  slots_taken: 'the slot was booked by someone else while the guest was paying',
  amount_mismatch: 'the amount PayU charged does not match the booking advance',
  paid_after_expiry: 'the payment arrived after the unpaid booking had expired',
};

const notifyPaymentNeedsAttention = async (booking, reason) => {
  const homestay = await loadHomestay(booking);
  const d = await bookingAlertData(booking, homestay);
  return notify({
    recipients: await recipientsFor.admins(),
    type: 'payment.refund_due',
    title: 'Refund needed',
    message:
      `${d.bookingId} · ${whoText(d)} · ${d.homestayName}: PayU collected ` +
      `${inr(booking.advanceAmount)} (txn ${booking.payuTxnId}${booking.payuMihpayid ? `, ref ${booking.payuMihpayid}` : ''}) ` +
      `but ${REFUND_REASONS[reason] || reason}. Refund it in PayU, then record the refund under Payments.`,
    data: { ...d, reason, payuTxnId: booking.payuTxnId, payuMihpayid: booking.payuMihpayid },
    entity: { kind: 'booking', id: d.bookingId },
    dedupeKey: `payment.refund_due:${d.bookingId}`,
  });
};

// ── Partner applications and owner onboarding (admins only) ────────────────

const applicationData = (app) => ({
  applicationId: app.id,
  fullName: app.fullName,
  phone: app.contactNumber,
  email: app.email,
  homestayName: app.homestayName,
  location: app.location,
  status: app.status,
});

const notifyApplicationSubmitted = async (app) =>
  notify({
    recipients: await recipientsFor.admins(),
    type: 'application.submitted',
    title: 'New partner application',
    message: `${app.fullName} (${app.contactNumber}) applied to list ${app.homestayName}${app.location ? `, ${app.location}` : ''}.`,
    data: applicationData(app),
    entity: { kind: 'application', id: app.id },
    dedupeKey: `application.submitted:${app.id}`,
  });

const notifyApplicationReviewed = async (app, reviewer) =>
  notify({
    recipients: await recipientsFor.admins(),
    type: `application.${app.status}`,
    title: app.status === 'approved' ? 'Partner application approved' : 'Partner application rejected',
    message: `${app.homestayName} (${app.fullName}) was ${app.status} by ${(reviewer && reviewer.fullName) || 'an admin'}.`,
    data: applicationData(app),
    entity: { kind: 'application', id: app.id },
    dedupeKey: `application.${app.status}:${app.id}`,
  });

const notifyOwnerAccountCompleted = async (user, app) =>
  notify({
    recipients: await recipientsFor.admins(),
    type: 'owner.account_completed',
    title: 'Owner account created',
    message: `${user.fullName} (${user.email}) created their owner account for ${app.homestayName}.`,
    data: { ...applicationData(app), ownerId: user.id, ownerEmail: user.email, ownerPhone: user.phone },
    entity: { kind: 'owner', id: user.id },
    dedupeKey: `owner.account_completed:${user.id}`,
  });

module.exports = {
  notify,
  recipientsFor,
  notifyBookingConfirmed,
  notifyBookingCancelled,
  notifyPaymentNeedsAttention,
  notifyApplicationSubmitted,
  notifyApplicationReviewed,
  notifyOwnerAccountCompleted,
};
