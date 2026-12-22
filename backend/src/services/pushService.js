const crypto = require('crypto');
const webpush = require('web-push');
const env = require('../config/env');
const { PushSubscription } = require('../models');

// Web Push (VAPID): system notifications in Chrome on phones and laptops,
// delivered by the browser's own push service even when the portal is
// closed. Free and needs no third-party account, only the VAPID key pair.

const { enabled } = env.push;
if (enabled) {
  webpush.setVapidDetails(env.push.subject, env.push.publicKey, env.push.privateKey);
} else {
  // eslint-disable-next-line no-console
  console.warn('[push] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set: phone/laptop push alerts are off.');
}

const hashEndpoint = (endpoint) => crypto.createHash('sha256').update(endpoint).digest('hex');

// Same mapping as notificationLink() in the admin panel's NotificationItem.
const linkFor = (n) => {
  const kind = n.entityKind;
  const id = n.entityId;
  if (kind === 'booking' && id) return `/bookings/${encodeURIComponent(id)}`;
  if (kind === 'application' && id) return `/applications?open=${encodeURIComponent(id)}`;
  if (kind === 'owner' && id) return `/owners/${encodeURIComponent(id)}`;
  return '/notifications';
};

const clip = (text, max) => {
  const s = String(text || '');
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

// Save (or move to this user) the subscription a browser created.
const saveSubscription = async (userId, subscription, userAgent) => {
  const endpointHash = hashEndpoint(subscription.endpoint);
  const values = {
    userId,
    endpoint: subscription.endpoint,
    endpointHash,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
  };
  const existing = await PushSubscription.findOne({ where: { endpointHash } });
  if (existing) return existing.update(values);
  return PushSubscription.create(values);
};

const removeSubscription = (userId, endpoint) =>
  PushSubscription.destroy({ where: { userId, endpointHash: hashEndpoint(endpoint) } });

// Push one saved notification to every device of its recipient. Never throws:
// a failed push must not break the event that caused it.
const sendNotification = async (notification) => {
  if (!enabled) return;
  const subs = await PushSubscription.findAll({ where: { userId: notification.recipientId } });
  if (!subs.length) return;

  const payload = JSON.stringify({
    title: clip(notification.title, 120),
    body: clip(notification.message, 180),
    url: linkFor(notification),
    tag: String(notification.id),
    notificationId: String(notification.id),
  });

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          { TTL: 24 * 60 * 60, urgency: 'high', timeout: 10000 }
        );
        await sub.update({ lastSuccessAt: new Date() });
      } catch (err) {
        // 404/410: the browser dropped this subscription (site data cleared,
        // permission revoked, uninstalled). Forget it.
        if (err.statusCode === 404 || err.statusCode === 410) {
          await sub.destroy().catch(() => {});
          return;
        }
        // eslint-disable-next-line no-console
        console.error('[push] Send failed', err.statusCode || '', err.body || err.message);
      }
    })
  );
};

module.exports = {
  enabled,
  publicKey: env.push.publicKey,
  saveSubscription,
  removeSubscription,
  sendNotification,
};
