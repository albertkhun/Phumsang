const asyncHandler = require('express-async-handler');
const { literal, UniqueConstraintError } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { sequelize, Coupon, Homestay, Booking } = require('../models');
const { include } = require('../services/bookingService');

// Discount Coupons (admin). Coupons are applied at checkout by guests; the
// discount comes off the balance paid at the homestay.

const optionalPositiveInt = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : NaN;
};
const optionalAmount = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};
const optionalDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
};

// Validates a create/update body. Returns { values, homestayIds } or throws 422.
const parseCoupon = (body) => {
  const errors = [];
  const code = String(body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) errors.push('Code must be 3–40 letters, numbers, - or _.');

  const discountType = body.discountType;
  if (!['fixed', 'percent', 'per_person'].includes(discountType)) errors.push('Choose a fixed (₹), per person (₹) or percentage discount.');
  const value = Number(body.value);
  if (!Number.isFinite(value) || value <= 0) errors.push('Discount value must be more than 0.');
  if (discountType === 'percent' && value > 100) errors.push('A percentage discount cannot exceed 100%.');

  const maxDiscount = discountType === 'percent' ? optionalAmount(body.maxDiscount) : null;
  if (Number.isNaN(maxDiscount)) errors.push('Maximum discount must be 0 or more.');
  const minBookingAmount = optionalAmount(body.minBookingAmount) ?? 0;
  if (Number.isNaN(minBookingAmount)) errors.push('Minimum booking amount must be 0 or more.');

  const stayType = body.stayType || 'all';
  if (!['all', 'day', 'night'].includes(stayType)) errors.push('Choose day stays, night stays or both.');

  const appliesToAll = body.appliesToAll !== false && body.appliesToAll !== 'false';
  const homestayIds = Array.isArray(body.homestayIds) ? [...new Set(body.homestayIds.map(String))] : [];
  if (!appliesToAll && homestayIds.length === 0) errors.push('Select at least one homestay, or apply to all.');

  const startsAt = optionalDate(body.startsAt);
  const endsAt = optionalDate(body.endsAt);
  if (startsAt === 'invalid' || endsAt === 'invalid') errors.push('Invalid start or expiry date.');
  else if (startsAt && endsAt && endsAt <= startsAt) errors.push('Expiry must be after the start date.');

  const totalUsageLimit = optionalPositiveInt(body.totalUsageLimit);
  const perCustomerLimit = optionalPositiveInt(body.perCustomerLimit);
  const firstBookingsPerHomestay = optionalPositiveInt(body.firstBookingsPerHomestay);
  if ([totalUsageLimit, perCustomerLimit, firstBookingsPerHomestay].some(Number.isNaN)) {
    errors.push('Usage limits must be whole numbers above 0 (or empty for no limit).');
  }

  const fundedBy = body.fundedBy || 'platform';
  if (!['platform', 'owner'].includes(fundedBy)) errors.push('Choose who funds the discount: phumsang.in or the owner.');

  if (errors.length) {
    const err = new Error(errors.join(' '));
    err.statusCode = 422;
    throw err;
  }

  return {
    values: {
      code,
      description: String(body.description || '').trim().slice(0, 255),
      discountType,
      value,
      maxDiscount,
      minBookingAmount,
      stayType,
      appliesToAll,
      startsAt,
      endsAt,
      totalUsageLimit,
      perCustomerLimit,
      firstBookingsPerHomestay,
      fundedBy,
      isActive: body.isActive === undefined ? true : body.isActive === true || body.isActive === 'true',
    },
    homestayIds: appliesToAll ? [] : homestayIds,
  };
};

const withUsage = {
  include: [
    [
      literal("(SELECT COUNT(*) FROM bookings b WHERE b.coupon_id = `Coupon`.`id` AND b.status IN ('confirmed','completed'))"),
      'usageCount',
    ],
    [
      literal("(SELECT COALESCE(SUM(b.discount_amount),0) FROM bookings b WHERE b.coupon_id = `Coupon`.`id` AND b.status IN ('confirmed','completed'))"),
      'discountGiven',
    ],
  ],
};

const couponJson = (c) => ({
  ...c.toJSON(),
  usageCount: Number(c.get('usageCount')) || 0,
  discountGiven: Number(c.get('discountGiven')) || 0,
});

const homestaysInclude = { model: Homestay, as: 'homestays', attributes: ['id', 'title'], through: { attributes: [] } };

// @route GET /api/admin/coupons
const listCoupons = asyncHandler(async (req, res) => {
  const coupons = await Coupon.findAll({ attributes: withUsage, include: [homestaysInclude], order: [['createdAt', 'DESC']] });
  return success(res, 200, 'Coupons fetched.', coupons.map(couponJson));
});

// @route GET /api/admin/coupons/:id  — coupon + bookings that used it
const getCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByPk(req.params.id, { attributes: withUsage, include: [homestaysInclude] });
  if (!coupon) return failure(res, 404, 'Coupon not found.');
  const bookings = await Booking.findAll({
    where: { couponId: coupon.id },
    include: [include.slots, include.homestay(['id', 'title'])],
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Coupon fetched.', { ...couponJson(coupon), bookings });
});

const saveCoupon = async (coupon, body) => {
  const { values, homestayIds } = parseCoupon(body);
  try {
    return await sequelize.transaction(async (t) => {
      const saved = coupon ? await coupon.update(values, { transaction: t }) : await Coupon.create(values, { transaction: t });
      await saved.setHomestays(homestayIds, { transaction: t });
      return saved;
    });
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      const e = new Error('A coupon with this code already exists.');
      e.statusCode = 409;
      throw e;
    }
    throw err;
  }
};

// @route POST /api/admin/coupons
const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await saveCoupon(null, req.body);
  const fresh = await Coupon.findByPk(coupon.id, { attributes: withUsage, include: [homestaysInclude] });
  return success(res, 201, 'Coupon created.', couponJson(fresh));
});

// @route PUT /api/admin/coupons/:id
const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByPk(req.params.id);
  if (!coupon) return failure(res, 404, 'Coupon not found.');
  await saveCoupon(coupon, req.body);
  const fresh = await Coupon.findByPk(coupon.id, { attributes: withUsage, include: [homestaysInclude] });
  return success(res, 200, 'Coupon updated.', couponJson(fresh));
});

// @route PATCH /api/admin/coupons/:id/status  body: { isActive }
const setCouponStatus = asyncHandler(async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') return failure(res, 400, 'isActive must be a boolean.');
  const coupon = await Coupon.findByPk(req.params.id);
  if (!coupon) return failure(res, 404, 'Coupon not found.');
  await coupon.update({ isActive: req.body.isActive });
  return success(res, 200, req.body.isActive ? 'Coupon activated.' : 'Coupon deactivated.', coupon);
});

module.exports = { listCoupons, getCoupon, createCoupon, updateCoupon, setCouponStatus };
