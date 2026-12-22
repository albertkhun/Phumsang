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

module.exports = { getPublicKey, subscribe, unsubscribe };
