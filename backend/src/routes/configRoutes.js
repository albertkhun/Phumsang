const express = require('express');
const env = require('../config/env');
const { success } = require('../utils/apiResponse');

const router = express.Router();

// Frontends fetch this instead of baking the Maps key into three separate
// .env files - one source of truth, still safe to expose (Maps JS keys are
// meant to be used client-side and restricted by HTTP referrer in the Google Cloud console).
router.get('/', (req, res) => {
  return success(res, 200, 'Public config fetched.', {
    googleMapsApiKey: env.googleMapsApiKey,
    razorpayKeyId: env.razorpay.keyId,
  });
});

module.exports = router;
