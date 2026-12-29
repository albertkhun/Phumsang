const crypto = require('crypto');
const { Op } = require('sequelize');
const { sequelize, OwnerSubscription, User, Homestay } = require('../models');
const settingsService = require('./settingsService');
const notificationService = require('./notificationService');
const mailer = require('./mailer');
const payu = require('../config/payu');
const env = require('../config/env');
const { runTransaction } = require('../utils/transactions');

// Owner Pro plan: pricing, activation (PayU or admin), expiry with a grace
// period, and the Basic listing limit.
//
//   Basic (free): one homestay (adding more needs Pro).
//   Pro:          several homestays in one portal, Customers, Reports & export,
//                 featured placement and a Pro badge on the guest site.
//
// users.plan / users.plan_ends_at are the denormalised current state, kept in
// sync here from the owner_subscriptions rows. isPro(owner) is the one check
// every Pro feature uses.

const DURATIONS = [1, 3, 6, 12];
const DAY = 24 * 60 * 60 * 1000;
const round2 = (n) => Math.round(n * 100) / 100;

const discountKey = { 3: 'proDiscount3m', 6: 'proDiscount6m', 12: 'proDiscount12m' };

const addMonths = (date, months) => {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  // 31 Jan + 1 month → 28/29 Feb, not 2/3 Mar.
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d;
};

// ── Pricing ────────────────────────────────────────────────────────────────

/** Price of `months` of Pro, GST included, from the admin's Settings. */
const quote = async (months) => {
  const s = await settingsService.getAll();
  const m = Number(months);
  if (!DURATIONS.includes(m)) {
    const err = new Error('Choose 1, 3, 6 or 12 months.');
    err.statusCode = 422;
    throw err;
  }
  const monthlyPrice = Number(s.proMonthlyPrice) || 0;
  const discountPercent = m === 1 ? 0 : Number(s[discountKey[m]]) || 0;
  const fullPrice = monthlyPrice * m;
  const amount = Math.round(fullPrice * (1 - discountPercent / 100));
  const gstPercent = Number(s.gstPercent) || 0;
  return {
    months: m,
    monthlyPrice,
    discountPercent,
    fullPrice,
    amount,
    perMonth: round2(amount / m),
    savings: round2(fullPrice - amount),
    gstPercent,
    // The price includes GST; this is the GST part of it.
    gstAmount: round2((amount * gstPercent) / (100 + gstPercent)),
  };
};

const quoteAll = () => Promise.all(DURATIONS.map(quote));

// ── Plan state ─────────────────────────────────────────────────────────────

const isPro = (owner) => !!owner && owner.plan === 'pro';

const graceDays = async () => Number(await settingsService.get('planGraceDays')) || 0;

/** { plan, isPro, endsAt, graceEndsAt, inGrace, daysLeft } for an owner. */
const planState = async (owner) => {
  const g = await graceDays();
  const endsAt = owner.planEndsAt ? new Date(owner.planEndsAt) : null;
  const graceEndsAt = endsAt ? new Date(endsAt.getTime() + g * DAY) : null;
  const now = Date.now();
  return {
    plan: owner.plan,
    isPro: isPro(owner),
    endsAt,
    graceEndsAt,
    graceDays: g,
    inGrace: isPro(owner) && !!endsAt && endsAt.getTime() <= now,
    daysLeft: endsAt ? Math.ceil((endsAt.getTime() - now) / DAY) : null,
  };
};

/** True once the owner has ever had an active Pro subscription. */
const hadPro = async (ownerId) => !!(await OwnerSubscription.count({ where: { ownerId, status: 'active' } }));

// ── Basic listing limit ────────────────────────────────────────────────────

/**
 * Basic owners keep one homestay listed; the rest get pausedForPlan.
 * keepId picks which one stays listed; otherwise the one already listed
 * (oldest first) does.
 */
const enforceBasicListing = async (ownerId, keepId = null, transaction = undefined) => {
  const homestays = await Homestay.findAll({
    where: { ownerId },
    attributes: ['id', 'pausedForPlan', 'createdAt'],
    order: [['createdAt', 'ASC']],
    transaction,
  });
  if (!homestays.length) return null;
  const keep =
    (keepId && homestays.find((h) => h.id === keepId)) || homestays.find((h) => !h.pausedForPlan) || homestays[0];
  await Homestay.update({ pausedForPlan: false }, { where: { id: keep.id }, transaction });
  await Homestay.update(
    { pausedForPlan: true },
    { where: { ownerId, id: { [Op.ne]: keep.id }, pausedForPlan: false }, transaction }
  );
  return keep.id;
};

/** Should a new homestay from this owner start paused? (Basic + one listed already.) */
const newHomestayPaused = async (owner) => {
  if (isPro(owner)) return false;
  const listed = await Homestay.count({ where: { ownerId: owner.id, pausedForPlan: false } });
  return listed > 0;
};

/** Basic owner chooses which homestay is listed. Pro owners have them all listed. */
const setListedHomestay = async (owner, homestayId) => {
  if (isPro(owner)) return null;
  return enforceBasicListing(owner.id, homestayId);
};

// ── Telling the owner ──────────────────────────────────────────────────────

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';

const ownerPortalUrl = (path = '/plan') => `${env.ownerPortalUrl}${path}`;

// In-app notification (once per dedupeKey) plus the same text by email.
const tellOwner = async (owner, { type, title, message, dedupeKey }) => {
  const created = await notificationService.notify({
    recipients: await notificationService.recipientsFor.owner(owner.id),
    type,
    title,
    message,
    data: { url: '/plan' },
    entity: { kind: 'owner', id: owner.id },
    dedupeKey,
  });
  if (created.length && owner.email && mailer.isConfigured()) {
    mailer
      .sendEmail({
        to: owner.email,
        subject: `${title} — phumsang.in`,
        text: `${message}\n\nManage your plan: ${ownerPortalUrl()}`,
        html: `<p>${message}</p><p><a href="${ownerPortalUrl()}">Manage your plan</a></p>`,
      })
      .catch((err) => console.error('[plan] Email failed:', err.message));
  }
};

const tellAdmins = async ({ type, title, message, ownerId, dedupeKey }) =>
  notificationService.notify({
    recipients: await notificationService.recipientsFor.admins(),
    type,
    title,
    message,
    data: { ownerId },
    entity: { kind: 'owner', id: ownerId },
    dedupeKey,
  });

// ── Activation / cancellation ──────────────────────────────────────────────

/**
 * Re-chains the owner's active subscriptions (each starts when the previous
 * one ends, or when it was paid if later) and syncs users.plan/plan_ends_at.
 * Returns the owner's new planEndsAt (or null).
 */
const syncOwnerPlan = async (ownerId, transaction) => {
  const owner = await User.findByPk(ownerId, { transaction, lock: transaction ? transaction.LOCK.UPDATE : undefined });
  const subs = await OwnerSubscription.findAll({
    where: { ownerId, status: 'active' },
    order: [
      ['paidAt', 'ASC'],
      ['createdAt', 'ASC'],
    ],
    transaction,
  });

  let cursor = null;
  for (const sub of subs) {
    const paid = new Date(sub.paidAt || sub.createdAt);
    const startsAt = cursor && cursor > paid ? cursor : paid;
    const endsAt = addMonths(startsAt, sub.months);
    if (+new Date(sub.startsAt) !== +startsAt || +new Date(sub.endsAt) !== +endsAt) {
      await sub.update({ startsAt, endsAt }, { transaction });
    }
    cursor = endsAt;
  }

  const g = await graceDays();
  const stillPro = !!cursor && cursor.getTime() + g * DAY > Date.now();
  await owner.update(
    { plan: stillPro ? 'pro' : 'basic', planEndsAt: cursor, planUpdatedAt: new Date() },
    { transaction }
  );
  if (stillPro) {
    await Homestay.update({ pausedForPlan: false }, { where: { ownerId }, transaction });
  } else {
    await enforceBasicListing(ownerId, null, transaction);
  }
  return { owner, endsAt: cursor, isPro: stillPro };
};

// Runs `work(freshSub, t)` with the owner and then the subscription locked, so
// PayU's redirect, its webhook, the reconciliation job and an admin act on a
// plan one at a time and always see its latest status.
const withSubscriptionLock = (sub, work) =>
  runTransaction(async (t) => {
    await User.findByPk(sub.ownerId, { attributes: ['id'], transaction: t, lock: t.LOCK.UPDATE });
    const fresh = await OwnerSubscription.findByPk(sub.id, { transaction: t, lock: t.LOCK.UPDATE });
    return work(fresh, t);
  });

// Marks an unpaid checkout failed. Never touches one that has been paid.
const markFailed = (id, payment = {}) =>
  OwnerSubscription.update({ status: 'failed', ...payment }, { where: { id, status: 'pending_payment' } });

/**
 * Makes a subscription active and extends the owner's Pro. Returns null when
 * someone else activated or cancelled it first.
 */
const activate = async (sub, { paidAt = new Date(), payment = {} } = {}) => {
  const result = await withSubscriptionLock(sub, async (fresh, t) => {
    if (!['pending_payment', 'failed'].includes(fresh.status)) return null;
    await fresh.update({ status: 'active', paidAt, ...payment }, { transaction: t });
    return syncOwnerPlan(sub.ownerId, t);
  });
  await sub.reload();
  if (!result) return null;
  const { owner, endsAt } = result;
  await tellOwner(owner, {
    type: 'plan.activated',
    title: 'Pro plan active',
    message: `Your Pro plan is active until ${fmtDate(endsAt)}. All your homestays are listed on phumsang.in.`,
    dedupeKey: `plan.activated:${sub.id}`,
  });
  return result;
};

/** Admin grants Pro (paid offline, or free when amount is 0). */
const createManual = async ({ ownerId, months, amount, note, adminId }) => {
  const owner = await User.findByPk(ownerId);
  if (!owner || owner.role !== 'owner') {
    const err = new Error('Owner not found.');
    err.statusCode = 404;
    throw err;
  }
  const q = await quote(months);
  const paid = amount === undefined || amount === null || amount === '' ? q.amount : Number(amount);
  if (!Number.isFinite(paid) || paid < 0) {
    const err = new Error('Amount must be 0 or more.');
    err.statusCode = 422;
    throw err;
  }
  const sub = await OwnerSubscription.create({
    ownerId,
    months: q.months,
    amount: paid,
    gstAmount: round2((paid * q.gstPercent) / (100 + q.gstPercent)),
    discountPercent: q.discountPercent,
    source: 'admin',
    status: 'pending_payment',
    createdById: adminId,
    note: String(note || '').trim().slice(0, 500),
  });
  await activate(sub);
  return sub.reload();
};

/** Admin cancels a subscription (e.g. granted by mistake). */
const cancel = async (subId) => {
  const sub = await OwnerSubscription.findByPk(subId);
  if (!sub) {
    const err = new Error('Subscription not found.');
    err.statusCode = 404;
    throw err;
  }
  const result = await withSubscriptionLock(sub, async (fresh, t) => {
    if (!['active', 'pending_payment'].includes(fresh.status)) {
      const err = new Error('Only active or pending subscriptions can be cancelled.');
      err.statusCode = 409;
      throw err;
    }
    await fresh.update({ status: 'cancelled' }, { transaction: t });
    return syncOwnerPlan(sub.ownerId, t);
  });
  await sub.reload();
  return { sub, ...result };
};

// ── Online payment (PayU) ──────────────────────────────────────────────────

const generateTxnId = () => `SUB-${crypto.randomBytes(4).toString('hex')}-${Date.now()}`.slice(0, 25);
const payuFirstName = (name) => (String(name || '').trim().split(/\s+/)[0] || '').replace(/[^A-Za-z]/g, '') || 'Owner';

/** Creates a pending subscription and the signed PayU form for it. */
const startCheckout = async (owner, months) => {
  payu.assertPayUConfigured();
  const q = await quote(months);
  if (q.amount <= 0) {
    const err = new Error('Pro is not priced yet. Please contact phumsang.in.');
    err.statusCode = 409;
    throw err;
  }
  const sub = await OwnerSubscription.create({
    ownerId: owner.id,
    months: q.months,
    amount: q.amount,
    gstAmount: q.gstAmount,
    discountPercent: q.discountPercent,
    source: 'online',
    status: 'pending_payment',
    payuTxnId: generateTxnId(),
  });

  const payuParams = {
    key: env.payu.key,
    txnid: sub.payuTxnId,
    amount: Number(q.amount).toFixed(2),
    productinfo: `phumsang.in Pro - ${q.months} month${q.months > 1 ? 's' : ''}`,
    firstname: payuFirstName(owner.fullName),
    email: owner.email || `${String(owner.phone || '').replace(/\D/g, '')}@phumsang.in`,
    phone: owner.phone || '',
    surl: `${env.backendUrl}/api/payment/payu/subscription/success`,
    furl: `${env.backendUrl}/api/payment/payu/subscription/failure`,
    udf1: sub.id,
    udf2: 'subscription',
    udf3: '',
    udf4: '',
    udf5: '',
  };
  payuParams.hash = payu.requestHash(payuParams);
  return { subscription: sub, payuParams, payuEndpoint: payu.getPayUEndpoint() };
};

const isSubscriptionPayment = (body = {}) => body.udf2 === 'subscription' || String(body.txnid || '').startsWith('SUB-');

// PayU has the owner's money but no plan was started: an admin must sort it out.
const tellPaymentProblem = async (sub, r, why) => {
  const owner = await User.findByPk(sub.ownerId, { attributes: ['id', 'fullName'] });
  return tellAdmins({
    type: 'plan.payment_problem',
    title: 'Pro payment needs attention',
    message:
      `${owner ? owner.fullName : 'An owner'} paid ₹${Number(r.amount).toLocaleString('en-IN')} for Pro ` +
      `(txn ${r.txnid}${r.mihpayid ? `, ref ${r.mihpayid}` : ''}) but ${why}, so Pro was not activated. ` +
      'Refund it in PayU, or give the owner the plan under Subscriptions.',
    ownerId: sub.ownerId,
    dedupeKey: `plan.payment_problem:${sub.id}`,
  });
};

/**
 * Applies a verified PayU result (callback, webhook or verify API).
 * r: { subscriptionId?, txnid, status, amount, mihpayid, mode }
 * Returns { outcome: 'activated' | 'already' | 'failed' | 'rejected', sub }.
 */
const applyPayUResult = async (r) => {
  const where = r.subscriptionId ? { id: r.subscriptionId } : { payuTxnId: r.txnid };
  const sub = await OwnerSubscription.findOne({ where });
  if (!sub) return { outcome: 'rejected', reason: 'not_found' };
  if (sub.source !== 'online' || sub.payuTxnId !== r.txnid) {
    console.error('[PayU] Subscription txnid mismatch for', sub.id, 'expected', sub.payuTxnId, 'got', r.txnid);
    return { outcome: 'rejected', sub, reason: 'txnid_mismatch' };
  }
  if (sub.status === 'active') return { outcome: 'already', sub };
  if (sub.status !== 'pending_payment' && sub.status !== 'failed') {
    if (r.status === 'success') await tellPaymentProblem(sub, r, `the plan is ${sub.status}`);
    return { outcome: 'rejected', sub, reason: sub.status };
  }

  const payment = { payuMihpayid: r.mihpayid || null, payuMode: r.mode || null };
  if (r.status === 'success') {
    if (Math.abs(Number(r.amount) - Number(sub.amount)) > 0.01) {
      console.error('[PayU] Subscription amount mismatch for', sub.id, 'expected', sub.amount, 'got', r.amount);
      await markFailed(sub.id, payment);
      await tellPaymentProblem(sub, r, `the price was ₹${Number(sub.amount).toLocaleString('en-IN')}`);
      return { outcome: 'rejected', sub, reason: 'amount_mismatch' };
    }
    if (!(await activate(sub, { payment }))) {
      if (sub.status === 'active') return { outcome: 'already', sub };
      await tellPaymentProblem(sub, r, `the plan is ${sub.status}`);
      return { outcome: 'rejected', sub, reason: sub.status };
    }
    const owner = await User.findByPk(sub.ownerId, { attributes: ['id', 'fullName'] });
    await tellAdmins({
      type: 'plan.purchased',
      title: 'Owner bought Pro',
      message: `${owner ? owner.fullName : 'An owner'} paid ₹${Number(sub.amount).toLocaleString('en-IN')} for ${sub.months} month${sub.months > 1 ? 's' : ''} of Pro.`,
      ownerId: sub.ownerId,
      dedupeKey: `plan.purchased:${sub.id}`,
    });
    return { outcome: 'activated', sub };
  }
  await markFailed(sub.id, payment);
  return { outcome: 'failed', sub };
};

/** Asks PayU about checkouts whose browser redirect never came back. */
const MIN = 60 * 1000;
let reconciling = false;
const reconcilePendingSubscriptions = async () => {
  if (reconciling || !payu.isPayUConfigured()) return null;
  reconciling = true;
  try {
    const now = Date.now();
    const pending = await OwnerSubscription.findAll({
      where: { source: 'online', status: 'pending_payment', createdAt: { [Op.lt]: new Date(now - 15 * MIN) } },
      order: [['createdAt', 'ASC']],
      limit: 50,
    });
    if (!pending.length) return null;
    let results = null;
    try {
      results = await payu.verifyTransactions(pending.map((s) => s.payuTxnId).filter(Boolean));
    } catch (err) {
      console.error('[plan] PayU verify failed:', err.message);
    }
    for (const sub of pending) {
      const t = results ? results[sub.payuTxnId] : undefined;
      const age = now - new Date(sub.createdAt).getTime();
      try {
        if (t && (t.status === 'success' || t.status === 'failure')) {
          await applyPayUResult({ subscriptionId: sub.id, txnid: sub.payuTxnId, ...t });
        } else if ((results && age > 2 * 60 * MIN) || age > 7 * 24 * 60 * MIN) {
          await markFailed(sub.id);
        }
      } catch (err) {
        console.error('[plan] Reconcile failed for', sub.id, err);
      }
    }
    return null;
  } finally {
    reconciling = false;
  }
};

// ── Daily expiry ───────────────────────────────────────────────────────────

/**
 * Reminders 7 days and 1 day before the end date, on the end date (grace
 * starts) and when grace ends (back to Basic). Each is sent once per end date.
 */
const runExpiry = async () => {
  try {
    const g = await graceDays();
    const owners = await User.findAll({ where: { role: 'owner', plan: 'pro', planEndsAt: { [Op.ne]: null } } });
    const now = Date.now();
    for (const owner of owners) {
      const end = new Date(owner.planEndsAt);
      const key = end.toISOString().slice(0, 10);
      const msLeft = end.getTime() - now;
      const graceEnd = end.getTime() + g * DAY;
      try {
        if (now >= graceEnd) {
          await sequelize.transaction((t) => syncOwnerPlan(owner.id, t));
          await tellOwner(owner, {
            type: 'plan.ended',
            title: 'Back on the Basic plan',
            message:
              'Your Pro plan has ended. One homestay stays listed; the others are hidden from guests until you renew. Customers and Reports are view-only.',
            dedupeKey: `plan.ended:${owner.id}:${key}`,
          });
        } else if (msLeft <= 0) {
          await tellOwner(owner, {
            type: 'plan.grace',
            title: 'Pro plan ended — grace period',
            message: `Your Pro plan ended on ${fmtDate(end)}. Renew by ${fmtDate(graceEnd)} to keep all your homestays listed.`,
            dedupeKey: `plan.grace:${owner.id}:${key}`,
          });
        } else if (msLeft <= DAY) {
          await tellOwner(owner, {
            type: 'plan.expiring',
            title: 'Pro plan ends tomorrow',
            message: `Your Pro plan ends on ${fmtDate(end)}. Renew now to keep every homestay listed.`,
            dedupeKey: `plan.expiring1:${owner.id}:${key}`,
          });
        } else if (msLeft <= 7 * DAY) {
          await tellOwner(owner, {
            type: 'plan.expiring',
            title: 'Pro plan ends in a week',
            message: `Your Pro plan ends on ${fmtDate(end)}. Renew to keep every homestay listed.`,
            dedupeKey: `plan.expiring7:${owner.id}:${key}`,
          });
        }
      } catch (err) {
        console.error('[plan] Expiry failed for owner', owner.id, err);
      }
    }
  } catch (err) {
    console.error('[plan] Expiry run failed:', err);
  }
};

// ── One-off upgrades, safe to run on every start ───────────────────────────

const runStartupMigrations = async () => {
  try {
    // Coupons no longer depend on the plan; 'plan' coupons were owner-funded
    // for every Basic owner, which is everyone at launch.
    const [coupons] = await sequelize.query("UPDATE coupons SET funded_by = 'owner' WHERE funded_by = 'plan'");
    if (coupons.affectedRows) console.log(`[plan] Moved ${coupons.affectedRows} 'depends on plan' coupon(s) to owner-funded`);

    // Pro set by hand before subscriptions existed (no end date) → Basic.
    // The admin re-grants Pro to owners who already paid.
    const [legacy] = await sequelize.query(
      "UPDATE users SET plan = 'basic', plan_updated_at = UTC_TIMESTAMP() WHERE plan = 'pro' AND plan_ends_at IS NULL"
    );
    if (legacy.affectedRows) console.log(`[plan] Moved ${legacy.affectedRows} legacy Pro owner(s) to Basic`);

    // Basic owners keep one listed homestay.
    const [rows] = await sequelize.query(
      `SELECT h.owner_id AS ownerId FROM homestays h JOIN users u ON u.id = h.owner_id
        WHERE u.plan = 'basic' AND h.paused_for_plan = 0 GROUP BY h.owner_id HAVING COUNT(*) > 1`
    );
    for (const { ownerId } of rows) await enforceBasicListing(ownerId);
    if (rows.length) console.log(`[plan] Applied the one-listing Basic limit for ${rows.length} owner(s)`);
  } catch (err) {
    console.error('[plan] Startup migration failed:', err);
  }
};

module.exports = {
  DURATIONS,
  quote,
  quoteAll,
  isPro,
  planState,
  hadPro,
  newHomestayPaused,
  setListedHomestay,
  enforceBasicListing,
  syncOwnerPlan,
  createManual,
  cancel,
  startCheckout,
  isSubscriptionPayment,
  applyPayUResult,
  reconcilePendingSubscriptions,
  runExpiry,
  runStartupMigrations,
};
