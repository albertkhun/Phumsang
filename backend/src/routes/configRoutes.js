const express = require('express');
const env = require('../config/env');
const { success } = require('../utils/apiResponse');

const router = express.Router();

// Frontends fetch this for the Google Maps API key.
// PayU key is no longer exposed here — it's embedded server-side in the payment form.
router.get('/', (req, res) => {
  return success(res, 200, 'Public config fetched.', {
    googleMapsApiKey: env.googleMapsApiKey,
    // PayU integration uses server-side redirect; no client-side key needed.
    paymentGateway: 'payu',
  });
});

module.exports = router;
