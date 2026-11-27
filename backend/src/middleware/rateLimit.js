const rateLimit = require('express-rate-limit');
const { failure } = require('../utils/apiResponse');

// Per-IP limits on public endpoints that could be abused (password guessing,
// spam partner applications, coupon code guessing). Behind a proxy/CDN set
// TRUST_PROXY so the real client IP is used.
const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => failure(res, 429, message),
  });

const authLimiter = make(15 * 60 * 1000, 100, 'Too many sign-in attempts. Please wait a few minutes and try again.');
const applicationLimiter = make(60 * 60 * 1000, 20, 'Too many applications from this network. Please try again later.');
const couponLimiter = make(15 * 60 * 1000, 120, 'Too many coupon attempts. Please wait a few minutes and try again.');
// Every checkout attempt creates a pending booking row.
const checkoutLimiter = make(15 * 60 * 1000, 30, 'Too many booking attempts. Please wait a few minutes and try again.');

module.exports = { authLimiter, applicationLimiter, couponLimiter, checkoutLimiter };
