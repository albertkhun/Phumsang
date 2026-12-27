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

// Send one payload to one device. Never throws: returns { ok, statusCode, error }.
const deliver = async (sub, payload) => {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 24 * 60 * 60, urgency: 'high', timeout: 10000 }
    );
  } catch (err) {
    const result = { ok: false, statusCode: err.statusCode || null, error: err.body || err.code || err.message };
    // 404/410: the browser dropped this subscription (site data cleared,
    // permission revoked, uninstalled). Forget it.
    if (err.statusCode === 404 || err.statusCode === 410) {
      await sub.destroy().catch(() => {});
      return result;
    }
    // eslint-disable-next-line no-console
    console.error('[push] Send failed', err.statusCode || '', err.body || err.message);
    return result;
  }
  // The push went out; a failed bookkeeping write must not report otherwise.
  // eslint-disable-next-line no-console
  await sub.update({ lastSuccessAt: new Date() }).catch((err) => console.error('[push] Could not save success time', err.message));
  return { ok: true, statusCode: null, error: null };
};

// Push one saved notification to every device of its recipient. A failed push
// must not break the event that caused it.
const sendNotification = async (notification) => {
  if (!enabled) return;
  const subs = await PushSubscription.findAll({ where: { userId: notification.recipientId } });
  if (!subs.length) return;

  const payload = {
    title: clip(notification.title, 120),
    body: clip(notification.message, 180),
    url: linkFor(notification),
    tag: String(notification.id),
    notificationId: String(notification.id),
  };
  await Promise.all(subs.map((sub) => deliver(sub, payload)));
};

// Test alert to one of the user's own registered devices. Returns null when
// that device is not registered, otherwise the deliver() result.
const sendTest = async (userId, endpoint) => {
  const sub = await PushSubscription.findOne({ where: { userId, endpointHash: hashEndpoint(endpoint) } });
  if (!sub) return null;
  return deliver(sub, {
    title: 'Test alert',
    body: 'Phumsang alerts reach this device.',
    url: '/settings',
    tag: 'push-test',
  });
};

module.exports = {
  enabled,
  publicKey: env.push.publicKey,
  saveSubscription,
  removeSubscription,
  sendNotification,
  sendTest,
};
