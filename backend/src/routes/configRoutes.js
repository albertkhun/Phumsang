const express = require('express');
const env = require('../config/env');
const asyncHandler = require('express-async-handler');
const { success } = require('../utils/apiResponse');
const settingsService = require('../services/settingsService');

const router = express.Router();

// Frontends fetch this for the platform settings and the Google Sign-In
// client ID (public by design — it identifies the app, it is not a secret).
// PayU key is no longer exposed here — it's embedded server-side in the payment form.
router.get('/', asyncHandler(async (req, res) => {
  // Same for every visitor and rarely changes: let browsers reuse it briefly.
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  return success(res, 200, 'Public config fetched.', {
    ...(await settingsService.publicSettings()),
    googleClientId: env.googleClientId || null,
    // PayU integration uses server-side redirect; no client-side key needed.
    paymentGateway: 'payu',
  });
}));

module.exports = router;
