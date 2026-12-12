const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { HomestayDiscount } = require('../models');
const { findOwnedHomestay } = require('./slotController');
const { todayIST } = require('../utils/dates');

// Owner discounts: separate Day / Night prices for one homestay that apply on
// specific dates, a date range, certain weekdays, or every day. The homestay's
// normal prices are never touched.

const MAX_DISCOUNTS_PER_HOMESTAY = 20;
const MAX_SPECIFIC_DATES = 60;
const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;
const SCHEDULE_TYPES = ['dates', 'range', 'weekly', 'always'];

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

// A real calendar date in YYYY-MM-DD form (rejects e.g. 2026-13-45).
const isValidDate = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
};

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Optional discounted price for one slot: blank means "no discount for this
// slot". It must be above ₹0 and below the homestay's normal price.
const parseSlotPrice = (value, label, normalPrice) => {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n <= 0) throw httpError(400, `${label} discount price must be more than ₹0.`);
  if (n >= Number(normalPrice)) {
    throw httpError(400, `${label} discount price must be less than the normal ${label.toLowerCase()} price of ${inr(normalPrice)}.`);
  }
  return Math.round(n * 100) / 100;
};

// Validates the request body and returns the columns to save. Fields that do
// not belong to the chosen schedule are cleared.
const parseDiscountInput = (body, homestay) => {
  const name = body.name === undefined || body.name === null ? '' : String(body.name).trim();
  if (name.length > 80) throw httpError(400, 'The discount name can be at most 80 characters.');

  const dayPrice = parseSlotPrice(body.dayPrice, 'Day', homestay.dayPrice);
  const nightPrice = parseSlotPrice(body.nightPrice, 'Night', homestay.nightPrice);
  if (dayPrice === null && nightPrice === null) {
    throw httpError(400, 'Enter a discounted Day price, a discounted Night price, or both.');
  }

  const { scheduleType } = body;
  if (!SCHEDULE_TYPES.includes(scheduleType)) {
    throw httpError(400, 'Choose when the discount applies: specific dates, a date range, weekdays or always.');
  }

  const today = todayIST();
  const fields = {
    name: name || null,
    dayPrice,
    nightPrice,
    scheduleType,
    dates: null,
    startDate: null,
    endDate: null,
    weekdays: null,
  };

  if (scheduleType === 'dates') {
    const list = Array.isArray(body.dates) ? body.dates : [];
    if (!list.every(isValidDate)) throw httpError(400, 'Dates must be valid YYYY-MM-DD dates.');
    const dates = [...new Set(list)].sort();
    if (dates.length === 0) throw httpError(400, 'Select at least one date.');
    if (dates.length > MAX_SPECIFIC_DATES) throw httpError(400, `You can select at most ${MAX_SPECIFIC_DATES} dates. Use a date range for longer periods.`);
    if (dates[dates.length - 1] < today) throw httpError(400, 'All the selected dates are in the past.');
    fields.dates = dates;
  } else if (scheduleType === 'range') {
    const { startDate, endDate } = body;
    if (!isValidDate(startDate) || !isValidDate(endDate)) throw httpError(400, 'Choose a start date and an end date.');
    if (endDate < startDate) throw httpError(400, 'The end date must be on or after the start date.');
    const span = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / DAY_MS + 1;
    if (span > MAX_RANGE_DAYS) throw httpError(400, `A date range can be at most ${MAX_RANGE_DAYS} days. Use “Always active” for longer offers.`);
    if (endDate < today) throw httpError(400, 'The date range is in the past.');
    fields.startDate = startDate;
    fields.endDate = endDate;
  } else if (scheduleType === 'weekly') {
    const list = Array.isArray(body.weekdays) ? body.weekdays.map(Number) : [];
    if (!list.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) throw httpError(400, 'Weekdays must be between Sunday and Saturday.');
    const weekdays = [...new Set(list)].sort((a, b) => a - b);
    if (weekdays.length === 0) throw httpError(400, 'Select at least one weekday.');
    fields.weekdays = weekdays;
  }

  return fields;
};

// Loads a discount of the (owned) homestay in the URL.
const findDiscount = async (req, res, homestay) => {
  const discount = await HomestayDiscount.findOne({
    where: { id: req.params.discountId, homestayId: homestay.id },
  });
  if (!discount) {
    failure(res, 404, 'Discount not found.');
    return null;
  }
  return discount;
};

// @route GET /api/owner/homestays/:id/discounts
// @access Private (owner - must own the homestay)
const listDiscounts = asyncHandler(async (req, res) => {
  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;
  const discounts = await HomestayDiscount.findAll({
    where: { homestayId: homestay.id },
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Discounts fetched.', discounts);
});

// @route POST /api/owner/homestays/:id/discounts
// @access Private (owner)
const createDiscount = asyncHandler(async (req, res) => {
  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;

  const count = await HomestayDiscount.count({ where: { homestayId: homestay.id } });
  if (count >= MAX_DISCOUNTS_PER_HOMESTAY) {
    return failure(res, 400, `A homestay can have at most ${MAX_DISCOUNTS_PER_HOMESTAY} discounts. Remove one you no longer need.`);
  }

  const fields = parseDiscountInput(req.body, homestay);
  const discount = await HomestayDiscount.create({ ...fields, homestayId: homestay.id, isActive: true });
  return success(res, 201, 'Discount created.', discount);
});

// @route PUT /api/owner/homestays/:id/discounts/:discountId
// @access Private (owner)
const updateDiscount = asyncHandler(async (req, res) => {
  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;
  const discount = await findDiscount(req, res, homestay);
  if (!discount) return undefined;

  discount.set(parseDiscountInput(req.body, homestay));
  await discount.save();
  return success(res, 200, 'Discount updated.', discount);
});

// @route PATCH /api/owner/homestays/:id/discounts/:discountId/active
// body: { isActive: boolean }
// @access Private (owner)
const setDiscountActive = asyncHandler(async (req, res) => {
  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;
  const discount = await findDiscount(req, res, homestay);
  if (!discount) return undefined;

  discount.isActive = req.body.isActive === true || req.body.isActive === 'true';
  await discount.save();
  return success(res, 200, discount.isActive ? 'Discount activated.' : 'Discount deactivated.', discount);
});

// @route DELETE /api/owner/homestays/:id/discounts/:discountId
// @access Private (owner)
const deleteDiscount = asyncHandler(async (req, res) => {
  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;
  const discount = await findDiscount(req, res, homestay);
  if (!discount) return undefined;

  await discount.destroy();
  return success(res, 200, 'Discount removed.', { id: req.params.discountId });
});

module.exports = { listDiscounts, createDiscount, updateDiscount, setDiscountActive, deleteDiscount };