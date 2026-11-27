const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { optionalAuth } = require('../middleware/authMiddleware');
const { couponLimiter } = require('../middleware/rateLimit');
const { previewCoupon } = require('../controllers/bookingController');
const { listPublicBanners } = require('../controllers/bannerController');

const router = express.Router();

// Homepage carousel: live banners in display order.
router.get('/banners', listPublicBanners);

// Checkout coupon preview (the booking itself re-validates server-side).
router.post(
  '/coupons/validate',
  couponLimiter,
  optionalAuth,
  [
    body('couponCode').isString().trim().notEmpty().withMessage('Enter a coupon code.'),
    body('homestayId').notEmpty(),
    body('slots').isArray({ min: 1 }),
    body('guestCount').isInt({ min: 1 }),
  ],
  validate,
  previewCoupon
);

module.exports = router;
