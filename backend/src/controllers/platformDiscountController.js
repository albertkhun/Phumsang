const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { sequelize, PlatformDiscount, Homestay } = require('../models');
const { httpError, parsePrices, parseName, parseSchedule, blank } = require('../utils/discountInput');
const discountService = require('../services/discountService');

// Admin discounts ("Phumsang offers"): Day / Night per-person prices and/or a
// kitchen use charge for one, several or all homestays, on specific dates, a
// date range, weekdays or always, optionally only for each homestay's first
// N online bookings. Same rules as owner discounts; where both cover a date
// and slot the lowest price wins.

const MAX_ACTIVE = 50;

const homestaysInclude = { model: Homestay, as: 'homestays', attributes: ['id', 'title'], through: { attributes: [] } };

// Validates a create/update body. Returns { values, homestayIds }.
const parseBody = async (body) => {
  const appliesToAll = body.appliesToAll !== false && body.appliesToAll !== 'false';
  const homestayIds = appliesToAll ? [] : [...new Set((Array.isArray(body.homestayIds) ? body.homestayIds : []).map(String))];

  let homestays = [];
  if (!appliesToAll) {
    if (homestayIds.length === 0) throw httpError(400, 'Select at least one homestay, or apply to all homestays.');
    homestays = await Homestay.findAll({
      where: { id: homestayIds },
      attributes: ['id', 'title', 'dayPrice', 'nightPrice', 'kitchenCharge'],
    });
    if (homestays.length !== homestayIds.length) throw httpError(400, 'One of the selected homestays no longer exists.');
  }

  let bookingLimitPerHomestay = null;
  if (!blank(body.bookingLimitPerHomestay)) {
    const n = Number(body.bookingLimitPerHomestay);
    if (!Number.isInteger(n) || n < 1 || n > 10000) {
      throw httpError(400, 'The booking limit must be a whole number above 0, or empty for no limit.');
    }
    bookingLimitPerHomestay = n;
  }

  return {
    values: {
      name: parseName(body),
      // Selected homestays: below each one's normal price. All homestays: a
      // homestay whose normal price is already lower simply doesn't get it.
      ...parsePrices(body, homestays, { named: true }),
      ...parseSchedule(body),
      appliesToAll,
      bookingLimitPerHomestay,
    },
    homestayIds,
  };
};

// Discount JSON with per-homestay usage: usage [{ homestayId, title, used }],
// totalUsed.
const withUsage = async (discounts) => {
  const used = await discountService.usageCounts(discounts.map((d) => d.id));
  const titles = new Map();
  if (used.size) {
    const ids = [...new Set([...used.keys()].map((k) => k.split(':')[1]))];
    (await Homestay.findAll({ where: { id: ids }, attributes: ['id', 'title'] })).forEach((h) => titles.set(h.id, h.title));
  }
  return discounts.map((d) => {
    const usage = [];
    used.forEach((count, key) => {
      const [discountId, homestayId] = key.split(':');
      if (discountId === d.id) usage.push({ homestayId, title: titles.get(homestayId) || 'Removed homestay', used: count });
    });
    usage.sort((a, b) => b.used - a.used);
    return { ...d.toJSON(), usage, totalUsed: usage.reduce((s, u) => s + u.used, 0) };
  });
};

const findWithHomestays = (id) => PlatformDiscount.findByPk(id, { include: [homestaysInclude] });

// @route GET /api/admin/discounts
const listPlatformDiscounts = asyncHandler(async (req, res) => {
  const rows = await PlatformDiscount.findAll({ include: [homestaysInclude], order: [['createdAt', 'DESC']] });
  return success(res, 200, 'Discounts fetched.', await withUsage(rows));
});

const assertActiveCap = async () => {
  const active = await PlatformDiscount.count({ where: { isActive: true } });
  if (active >= MAX_ACTIVE) {
    throw httpError(400, `At most ${MAX_ACTIVE} discounts can be active at once. Turn off one you no longer need.`);
  }
};

const save = async (discount, body, userId) => {
  const { values, homestayIds } = await parseBody(body);
  return sequelize.transaction(async (t) => {
    const saved = discount
      ? await discount.update(values, { transaction: t })
      : await PlatformDiscount.create({ ...values, isActive: true, createdById: userId }, { transaction: t });
    await saved.setHomestays(homestayIds, { transaction: t });
    return saved;
  });
};

// @route POST /api/admin/discounts
const createPlatformDiscount = asyncHandler(async (req, res) => {
  await assertActiveCap();
  const saved = await save(null, req.body, req.user.id);
  const [json] = await withUsage([await findWithHomestays(saved.id)]);
  return success(res, 201, 'Discount created.', json);
});

// @route PUT /api/admin/discounts/:id
const updatePlatformDiscount = asyncHandler(async (req, res) => {
  const discount = await PlatformDiscount.findByPk(req.params.id);
  if (!discount) return failure(res, 404, 'Discount not found.');
  await save(discount, req.body, req.user.id);
  const [json] = await withUsage([await findWithHomestays(discount.id)]);
  return success(res, 200, 'Discount updated.', json);
});

// @route PATCH /api/admin/discounts/:id/active  body: { isActive }
const setPlatformDiscountActive = asyncHandler(async (req, res) => {
  const discount = await PlatformDiscount.findByPk(req.params.id);
  if (!discount) return failure(res, 404, 'Discount not found.');
  const isActive = req.body.isActive === true || req.body.isActive === 'true';
  if (isActive && !discount.isActive) await assertActiveCap();
  discount.isActive = isActive;
  await discount.save();
  const [json] = await withUsage([await findWithHomestays(discount.id)]);
  return success(res, 200, isActive ? 'Discount activated.' : 'Discount deactivated.', json);
});

// @route DELETE /api/admin/discounts/:id
// Bookings keep the prices they were charged; only the usage rows go.
const deletePlatformDiscount = asyncHandler(async (req, res) => {
  const discount = await PlatformDiscount.findByPk(req.params.id);
  if (!discount) return failure(res, 404, 'Discount not found.');
  await discount.destroy();
  return success(res, 200, 'Discount removed.', { id: req.params.id });
});

module.exports = {
  listPlatformDiscounts,
  createPlatformDiscount,
  updatePlatformDiscount,
  setPlatformDiscountActive,
  deletePlatformDiscount,
};
