const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { PUSH_ROLES } = require('../config/notifications');
const pushService = require('../services/pushService');

const pushAllowed = (user) => pushService.enabled && PUSH_ROLES.includes(user.role);

// GET /api/notifications/push/public-key
const getPublicKey = asyncHandler(async (req, res) =>
  success(res, 200, 'Push config fetched.', {
    enabled: pushAllowed(req.user),
    publicKey: pushAllowed(req.user) ? pushService.publicKey : null,
  })
);

// POST /api/notifications/push/subscribe  { subscription: PushSubscriptionJSON }
const subscribe = asyncHandler(async (req, res) => {
  if (!pushAllowed(req.user)) return failure(res, 403, 'Push notifications are not available for this account.');

  const sub = req.body && req.body.subscription;
  const endpoint = sub && typeof sub.endpoint === 'string' ? sub.endpoint : '';
  const keys = (sub && sub.keys) || {};
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 2048) return failure(res, 400, 'Invalid push endpoint.');
  if (typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string' || !keys.p256dh || !keys.auth
    || keys.p256dh.length > 255 || keys.auth.length > 255) {
    return failure(res, 400, 'Invalid push keys.');
  }

  await pushService.saveSubscription(req.user.id, { endpoint, keys }, req.get('user-agent'));
  return success(res, 200, 'Push notifications enabled on this device.', { enabled: true });
});

// POST /api/notifications/push/unsubscribe  { endpoint }
const unsubscribe = asyncHandler(async (req, res) => {
  const endpoint = req.body && typeof req.body.endpoint === 'string' ? req.body.endpoint : '';
  if (!endpoint) return failure(res, 400, 'Endpoint is required.');
  await pushService.removeSubscription(req.user.id, endpoint);
  return success(res, 200, 'Push notifications disabled on this device.', { enabled: false });
});

// Why a test alert failed, in words an admin can act on.
const testFailure = ({ statusCode, error }) => {
  if (statusCode === 404 || statusCode === 410) {
    return 'This browser\'s alert registration has expired. Turn alerts off and on again on this device.';
  }
  if (statusCode === 401 || statusCode === 403) {
    return `The push service rejected the server's keys (${statusCode}). Check VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server.`;
  }
  if (statusCode) return `The push service refused the alert (${statusCode}).`;
  return `The server could not reach the push service (${error}).`;
};

// POST /api/notifications/push/test  { endpoint }
// Sends a test alert to this device and reports what the push service said.
const sendTest = asyncHandler(async (req, res) => {
  if (!pushAllowed(req.user)) return failure(res, 403, 'Push notifications are not available for this account.');
  const endpoint = req.body && typeof req.body.endpoint === 'string' ? req.body.endpoint : '';
  if (!endpoint) return failure(res, 400, 'Endpoint is required.');

  const result = await pushService.sendTest(req.user.id, endpoint);
  if (!result) return failure(res, 404, 'This device is not registered for alerts.');
  if (!result.ok) return failure(res, 502, testFailure(result));
  return success(res, 200, 'Test alert sent.', { sent: true });
});

module.exports = { getPublicKey, subscribe, unsubscribe, sendTest };
