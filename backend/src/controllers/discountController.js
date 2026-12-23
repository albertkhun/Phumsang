const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { HomestayDiscount } = require('../models');
const { findOwnedHomestay } = require('./slotController');
const { parsePrices, parseName, parseSchedule } = require('../utils/discountInput');
const discountService = require('../services/discountService');

// Owner discounts: separate Day / Night prices and/or a kitchen use charge for
// one homestay that apply on specific dates, a date range, certain weekdays,
// or every day. The homestay's normal prices are never touched.

const MAX_DISCOUNTS_PER_HOMESTAY = 20;

// Validates the request body and returns the columns to save. Fields that do
// not belong to the chosen schedule are cleared.
const parseDiscountInput = (body, homestay) => ({
  name: parseName(body),
  ...parsePrices(body, [homestay]),
  ...parseSchedule(body),
});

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

// @route GET /api/owner/homestays/:id/platform-discounts
// Phumsang offers (admin discounts) that currently cover this homestay,
// read-only, with how many of its bookings have used each one.
// @access Private (owner)
const listPlatformDiscounts = asyncHandler(async (req, res) => {
  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;
  const rows = await discountService.platformDiscountsFor(homestay.id);
  return success(res, 200, 'Phumsang offers fetched.', rows);
});

module.exports = { listPlatformDiscounts, listDiscounts, createDiscount, updateDiscount, setDiscountActive, deleteDiscount };