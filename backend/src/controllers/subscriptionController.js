const asyncHandler = require('express-async-handler');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { OwnerSubscription, User, Homestay } = require('../models');
const subscriptionService = require('../services/subscriptionService');

const fail = (res, err) => failure(res, err.statusCode || 400, err.message);

// ── Owner ──────────────────────────────────────────────────────────────────

// @route GET /api/owner/subscription
// @access Private (owner)
// Current plan, prices for 1/3/6/12 months, and billing history.
const getMySubscription = asyncHandler(async (req, res) => {
  const owner = req.user;
  const [state, quotes, history, hadPro, homestays] = await Promise.all([
    subscriptionService.planState(owner),
    subscriptionService.quoteAll(),
    OwnerSubscription.findAll({
      where: { ownerId: owner.id, status: { [Op.in]: ['active', 'failed', 'cancelled'] } },
      order: [['createdAt', 'DESC']],
      limit: 50,
    }),
    subscriptionService.hadPro(owner.id),
    Homestay.findAll({ where: { ownerId: owner.id }, attributes: ['id', 'title', 'pausedForPlan', 'status'] }),
  ]);
  return success(res, 200, 'Plan fetched.', {
    ...state,
    hadPro,
    quotes,
    history,
    homestays: homestays.map((h) => ({ _id: h.id, title: h.title, listed: !h.pausedForPlan, status: h.status })),
  });
});

// @route POST /api/owner/subscription/checkout   body: { months }
// @access Private (owner)
// Creates a pending Pro subscription and returns the signed PayU form.
const checkout = asyncHandler(async (req, res) => {
  try {
    const result = await subscriptionService.startCheckout(req.user, req.body.months);
    return success(res, 201, 'Proceed to PayU payment.', result);
  } catch (err) {
    return fail(res, err);
  }
});

// @route PATCH /api/owner/homestays/:id/listed
// @access Private (owner)
// Basic owners choose which one homestay is listed on phumsang.in.
const setListedHomestay = asyncHandler(async (req, res) => {
  const homestay = await Homestay.findOne({ where: { id: req.params.id, ownerId: req.user.id } });
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  await subscriptionService.setListedHomestay(req.user, homestay.id);
  return success(res, 200, `${homestay.title} is now your listed homestay.`, { listedId: homestay.id });
});

// ── Admin ──────────────────────────────────────────────────────────────────

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const ownerInclude = { model: User, as: 'owner', attributes: ['id', 'fullName', 'email', 'phone', 'plan', 'planEndsAt'] };
const adminInclude = { model: User, as: 'createdByUser', attributes: ['id', 'fullName'] };

// @route GET /api/admin/subscriptions?status=&state=active|expiring|grace|expired&q=&ownerId=
// @access Private (admin)
const listSubscriptions = asyncHandler(async (req, res) => {
  const where = {};
  if (['pending_payment', 'active', 'failed', 'cancelled'].includes(req.query.status)) where.status = req.query.status;
  if (req.query.ownerId) where.ownerId = req.query.ownerId;

  const now = new Date();
  const DAY = 24 * 60 * 60 * 1000;
  const grace = (await subscriptionService.planState({ plan: 'basic', planEndsAt: null })).graceDays;
  const ownerWhere = {};
  const state = req.query.state;
  if (state === 'active') Object.assign(ownerWhere, { plan: 'pro', planEndsAt: { [Op.gt]: now } });
  if (state === 'expiring') Object.assign(ownerWhere, { plan: 'pro', planEndsAt: { [Op.between]: [now, new Date(+now + 7 * DAY)] } });
  if (state === 'grace') Object.assign(ownerWhere, { plan: 'pro', planEndsAt: { [Op.lte]: now } });
  if (state === 'expired') Object.assign(ownerWhere, { plan: 'basic', planEndsAt: { [Op.ne]: null } });
  const q = String(req.query.q || '').trim();
  if (q) {
    const like = { [Op.like]: `%${escapeLike(q)}%` };
    ownerWhere[Op.or] = [{ fullName: like }, { email: like }, { phone: like }];
  }

  const rows = await OwnerSubscription.findAll({
    where,
    include: [{ ...ownerInclude, where: Reflect.ownKeys(ownerWhere).length ? ownerWhere : undefined }, adminInclude],
    order: [['createdAt', 'DESC']],
    limit: 500,
  });

  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [proOwners, revenueThisMonth] = await Promise.all([
    User.count({ where: { role: 'owner', plan: 'pro' } }),
    OwnerSubscription.sum('amount', { where: { status: 'active', paidAt: { [Op.gte]: monthStart } } }),
  ]);

  return success(res, 200, 'Subscriptions fetched.', {
    subscriptions: rows,
    totals: { proOwners, revenueThisMonth: Number(revenueThisMonth) || 0, graceDays: grace },
  });
});

// @route GET /api/admin/subscriptions/quote
// @access Private (admin)
const adminQuotes = asyncHandler(async (req, res) =>
  success(res, 200, 'Quotes fetched.', await subscriptionService.quoteAll())
);

// @route POST /api/admin/subscriptions   body: { ownerId, months, amount?, note? }
// @access Private (admin)
// Grant Pro after an offline payment (UPI / cash), or free with amount 0.
const grantSubscription = asyncHandler(async (req, res) => {
  try {
    const { ownerId, months, amount, note } = req.body || {};
    const sub = await subscriptionService.createManual({ ownerId, months, amount, note, adminId: req.user.id });
    const owner = await User.findByPk(sub.ownerId);
    return success(res, 201, `Pro active for ${owner.fullName} until ${new Date(owner.planEndsAt).toDateString()}.`, {
      subscription: sub,
      owner,
    });
  } catch (err) {
    return fail(res, err);
  }
});

// @route PATCH /api/admin/subscriptions/:id/cancel
// @access Private (admin)
const cancelSubscription = asyncHandler(async (req, res) => {
  try {
    const { sub, owner } = await subscriptionService.cancel(req.params.id);
    return success(res, 200, 'Subscription cancelled.', { subscription: sub, owner });
  } catch (err) {
    return fail(res, err);
  }
});

module.exports = {
  getMySubscription,
  checkout,
  setListedHomestay,
  listSubscriptions,
  adminQuotes,
  grantSubscription,
  cancelSubscription,
};
