const express = require('express');
const { handlePayUSuccess, handlePayUFailure, handlePayUWebhook } = require('../controllers/bookingController');

const router = express.Router();

/**
 * PayU POSTs back to these URLs after the user completes/fails/cancels payment.
 * These MUST be publicly accessible (no auth middleware).
 * PayU uses HTTP POST with URL-encoded body (application/x-www-form-urlencoded).
 *
 * Configure in PayU dashboard (or set as surl/furl in payment request):
 *   Success: POST /api/payment/payu/callback/success
 *   Failure: POST /api/payment/payu/callback/failure
 *
 * After verification, these handlers redirect the browser to frontend pages:
 *   Success → {FRONTEND_URL}/booking/success/:bookingId
 *   Failure → {FRONTEND_URL}/booking/failure/:bookingId
 */
router.post('/payu/callback/success', handlePayUSuccess);
router.post('/payu/callback/failure', handlePayUFailure);

/**
 * Server-to-server webhook. Set it in the PayU dashboard (Webhooks → Payment
 * success and Payment failure) as: POST {BACKEND_URL}/api/payment/payu/webhook
 * Confirms bookings whose browser redirect never arrived.
 */
router.post('/payu/webhook', handlePayUWebhook);

module.exports = router;
