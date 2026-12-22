const express = require('express');
const env = require('../config/env');
const asyncHandler = require('express-async-handler');
const { success } = require('../utils/apiResponse');
const settingsService = require('../services/settingsService');

const router = express.Router();

// Frontends fetch this for the Google Maps API key and the Google Sign-In
// client ID (public by design — it identifies the app, it is not a secret).
// PayU key is no longer exposed here — it's embedded server-side in the payment form.
// mapProvider: 'google' only when G_MAP=on and a Maps key is set; otherwise
// every map (guest + owner) uses Leaflet with satellite tiles, and no key is sent.
router.get('/', asyncHandler(async (req, res) => {
  // Same for every visitor and rarely changes: let browsers reuse it briefly.
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  const mapProvider = env.googleMapsEnabled && env.googleMapsApiKey ? 'google' : 'leaflet';
  return success(res, 200, 'Public config fetched.', {
    ...(await settingsService.publicSettings()),
    mapProvider,
    googleMapsApiKey: mapProvider === 'google' ? env.googleMapsApiKey : null,
    googleClientId: env.googleClientId || null,
    // PayU integration uses server-side redirect; no client-side key needed.
    paymentGateway: 'payu',
  });
}));

module.exports = router;
