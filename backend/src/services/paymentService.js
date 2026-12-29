const { Op, UniqueConstraintError } = require('sequelize');
const { sequelize, Booking } = require('../models');
const payu = require('../config/payu');
const slotService = require('./slotService');
const notificationService = require('./notificationService');
const { include } = require('./bookingService');

// Every PayU result (browser callback, server webhook, reconciliation job)
// goes through applyPayUResult, so a payment is confirmed, failed or flagged
// for refund the same way whichever arrives first. It is safe to call
// repeatedly and concurrently for the same transaction.

// Errors meaning "another booking got this slot first". Never a deadlock or a
// lock timeout: those say nothing about the slot, and treating them as taken
// would cancel a booking the guest has paid for.
const isSlotConflict = (err) => err.statusCode === 409 || err instanceof UniqueConstraintError;

// Alerts never block or fail the payment flow; duplicates are prevented by
// each notification's dedupeKey.
const inBackground = (label, fn) =>
  Promise.resolve()
    .then(fn)
    .catch((err) => console.error(`[Notify] ${label} failed:`, err));

const isUserCancel = (r) => r.status === 'userCancelled' || r.unmappedStatus === 'userCancelled';

// PayU has the guest's money but the booking can't be confirmed. Cancels the
// booking (if it isn't already) and alerts admins to refund it.
const markRefundDue = async (booking, reason, r) => {
  const [changed] = await Booking.update(
    {
      paymentStatus: 'refund_due',
      status: 'cancelled',
      payuMihpayid: r.mihpayid || booking.payuMihpayid,
      payuMode: r.mode || booking.payuMode,
    },
    { where: { id: booking.id, paymentStatus: { [Op.notIn]: ['paid', 'refund_due', 'refunded'] } } }
  );
  await booking.reload();
  if (changed) {
    console.error(`[PayU] Refund due for ${booking.bookingId} (${reason}), txnid ${booking.payuTxnId}`);
    inBackground('payment.refund_due', () => notificationService.notifyPaymentNeedsAttention(booking, reason));
  }
  return { outcome: 'refund_due', booking, reason };
};

/**
 * Applies a PayU transaction result to its booking.
 * r: { bookingId?, txnid, status, amount, mihpayid, mode, unmappedStatus }
 *    (status is PayU's: 'success' | 'failure' | 'pending' | …)
 * Callers must have authenticated r (hash check or PayU's verify API).
 *
 * Returns { outcome, booking?, reason? } where outcome is one of
 *   confirmed | already | pending | failed | refund_due | rejected | not_found
 */
const applyPayUResult = async (r) => {
  const where = r.bookingId ? { bookingId: r.bookingId } : r.txnid ? { payuTxnId: r.txnid } : null;
  if (!where) return { outcome: 'not_found', reason: 'missing_booking' };

  const booking = await Booking.findOne({
    where,
    include: [include.slots, include.homestay(['id', 'title', 'ownerId', 'dayPrice', 'nightPrice'])],
  });
  if (!booking) return { outcome: 'not_found', reason: 'booking_not_found' };
  if (booking.source !== 'online' || !r.txnid || booking.payuTxnId !== r.txnid) {
    console.error('[PayU] txnid mismatch for', booking.bookingId, 'expected', booking.payuTxnId, 'got', r.txnid);
    return { outcome: 'rejected', booking, reason: 'txnid_mismatch' };
  }

  // ── Not paid (yet) ────────────────────────────────────────────────────────
  if (r.status !== 'success') {
    // Bank still processing (common with UPI): leave it for reconciliation.
    if (r.status === 'pending') return { outcome: 'pending', booking, reason: 'pending' };
    const cancelled = isUserCancel(r);
    await Booking.update(
      { paymentStatus: cancelled ? 'cancelled' : 'failed' },
      { where: { id: booking.id, status: 'pending_payment', paymentStatus: { [Op.notIn]: ['paid', 'refund_due', 'refunded'] } } }
    );
    return { outcome: 'failed', booking, reason: cancelled ? 'userCancelled' : r.status || 'failed' };
  }

  // ── Paid ──────────────────────────────────────────────────────────────────
  if (booking.paymentStatus === 'paid') return { outcome: 'already', booking };
  if (['refund_due', 'refunded'].includes(booking.paymentStatus)) {
    return { outcome: 'refund_due', booking, reason: 'refund_due' };
  }

  const expected = Number(booking.advanceAmount).toFixed(2);
  const received = Number.parseFloat(r.amount || '0').toFixed(2);
  if (expected !== received) {
    console.error('[PayU] Amount mismatch for', booking.bookingId, 'expected', expected, 'got', received);
    return markRefundDue(booking, 'amount_mismatch', r);
  }
  if (booking.status === 'expired') return markRefundDue(booking, 'paid_after_expiry', r);
  if (booking.status !== 'pending_payment') {
    console.warn('[PayU] Unexpected status', booking.status, 'for paid booking', booking.bookingId);
    return { outcome: 'rejected', booking, reason: 'invalid_status' };
  }

  // Re-check slots, take them and confirm — all or nothing. If the database
  // can't do it now this throws and the booking stays pending: PayU's webhook
  // retry or the reconciliation job confirms it later.
  const slots = booking.slots.map((s) => ({ date: s.date, period: s.period }));
  let result;
  try {
    result = await slotService.withHomestayLock(booking.homestayId, async (t) => {
      // Row lock: concurrent callback / webhook / job runs go one at a time.
      const fresh = await Booking.findByPk(booking.id, { transaction: t, lock: t.LOCK.UPDATE });
      if (fresh.paymentStatus === 'paid') return 'already';
      if (fresh.status !== 'pending_payment') return fresh.status;

      await slotService.assertSlotsAvailable(booking.homestayId, slots, { transaction: t });
      await slotService.lockSlots(booking.homestayId, slots, booking.id, false, { transaction: t });
      await fresh.update(
        {
          payuMihpayid: r.mihpayid || null,
          payuMode: r.mode || null,
          paymentStatus: 'paid',
          status: 'confirmed',
          confirmedAt: new Date(),
          // Phumsang now owes the owner their share of the advance.
          payoutStatus: 'pending',
        },
        { transaction: t }
      );
      return 'confirmed';
    });
  } catch (err) {
    if (!isSlotConflict(err)) throw err;
    return markRefundDue(booking, 'slots_taken', r);
  }

  await booking.reload();
  if (result === 'already') return { outcome: 'already', booking };
  if (result === 'expired') return markRefundDue(booking, 'paid_after_expiry', r);
  if (result !== 'confirmed') {
    return { outcome: booking.paymentStatus === 'refund_due' ? 'refund_due' : 'rejected', booking, reason: 'invalid_status' };
  }

  console.log('[PayU] Booking confirmed:', booking.bookingId, 'mihpayid:', r.mihpayid);
  inBackground('booking.confirmed', () => notificationService.notifyBookingConfirmed(booking));
  return { outcome: 'confirmed', booking };
};

// ── Reconciliation ─────────────────────────────────────────────────────────
// Catches payments whose browser redirect never reached us, and expires
// checkouts that were abandoned.

const MIN = 60 * 1000;
const RECONCILE_AFTER_MS = 15 * MIN; // give the browser redirect time to arrive first
const EXPIRE_AFTER_MS = 2 * 60 * MIN; // PayU confirms it was not paid → expire
const HARD_EXPIRE_MS = 7 * 24 * 60 * MIN; // could never verify with PayU → expire anyway
const VERIFY_BATCH = 25;

const expireBooking = (id) =>
  Booking.update(
    {
      status: 'expired',
      paymentStatus: sequelize.literal("CASE WHEN payment_status = 'pending' THEN 'failed' ELSE payment_status END"),
    },
    { where: { id, status: 'pending_payment', paymentStatus: { [Op.notIn]: ['paid', 'refund_due', 'refunded'] } } }
  );

let running = false;

const reconcilePendingPayments = async () => {
  if (running) return null;
  running = true;
  const stats = { checked: 0, confirmed: 0, refundDue: 0, failed: 0, expired: 0, verifyErrors: 0 };
  try {
    const now = Date.now();
    const pending = await Booking.findAll({
      where: { source: 'online', status: 'pending_payment', createdAt: { [Op.lt]: new Date(now - RECONCILE_AFTER_MS) } },
      attributes: ['id', 'bookingId', 'payuTxnId', 'createdAt'],
      order: [['createdAt', 'ASC']],
      limit: 200,
    });

    for (let i = 0; i < pending.length; i += VERIFY_BATCH) {
      const batch = pending.slice(i, i + VERIFY_BATCH);

      // null = could not ask PayU (not configured / API error).
      let results = null;
      if (payu.isPayUConfigured()) {
        try {
          // eslint-disable-next-line no-await-in-loop
          results = await payu.verifyTransactions(batch.map((b) => b.payuTxnId).filter(Boolean));
        } catch (err) {
          stats.verifyErrors += 1;
          console.error('[reconcile] PayU verify failed:', err.message);
        }
      }

      for (const b of batch) {
        stats.checked += 1;
        const age = now - new Date(b.createdAt).getTime();
        const t = results && b.payuTxnId ? results[b.payuTxnId] : undefined;
        const status = t ? t.status : results ? 'Not Found' : null;

        try {
          if (status === 'success' || status === 'failure') {
            // eslint-disable-next-line no-await-in-loop
            const { outcome } = await applyPayUResult({ bookingId: b.bookingId, txnid: b.payuTxnId, ...t });
            if (outcome === 'confirmed') stats.confirmed += 1;
            else if (outcome === 'refund_due') stats.refundDue += 1;
            else if (outcome === 'failed') stats.failed += 1;
            if (status === 'success') continue;
          }
          if (status === 'pending') continue;

          if ((results && age > EXPIRE_AFTER_MS) || age > HARD_EXPIRE_MS) {
            // eslint-disable-next-line no-await-in-loop
            const [n] = await expireBooking(b.id);
            stats.expired += n;
          }
        } catch (err) {
          console.error('[reconcile] Failed for', b.bookingId, err);
        }
      }
    }

    if (stats.confirmed || stats.refundDue || stats.expired || stats.verifyErrors) {
      console.log('[reconcile]', JSON.stringify(stats));
    }
    return stats;
  } catch (err) {
    console.error('[reconcile] Run failed:', err);
    return null;
  } finally {
    running = false;
  }
};

/**
 * Admin records a refund made in the PayU dashboard.
 * Allowed for refund_due bookings and paid bookings that were cancelled.
 */
const recordRefund = async (booking, { reference, refundedAt }) => {
  const when = refundedAt ? new Date(refundedAt) : new Date();
  if (Number.isNaN(when.getTime())) {
    const err = new Error('Invalid refund date.');
    err.statusCode = 422;
    throw err;
  }
  await booking.update({
    paymentStatus: 'refunded',
    refundReference: String(reference || '').trim().slice(0, 120) || null,
    refundedAt: when,
    // Nothing is owed to the owner for a refunded advance (unless it was
    // already sent, which stays on record).
    ...(booking.payoutStatus === 'pending' ? { payoutStatus: 'not_applicable' } : {}),
  });
  return booking;
};

const canRecordRefund = (b) =>
  b.source === 'online' && (b.paymentStatus === 'refund_due' || (b.paymentStatus === 'paid' && b.status === 'cancelled'));

module.exports = { applyPayUResult, reconcilePendingPayments, recordRefund, canRecordRefund, isSlotConflict };
