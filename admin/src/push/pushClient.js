// Web Push for the admin panel: Chrome system notifications on this device,
// delivered even when the panel is closed. Free (browser push service +
// our own VAPID keys); see backend/src/services/pushService.js.
import { getPushPublicKey, sendPushTest, subscribePush, unsubscribePush } from '../api/notificationApi';

const SW_URL = '/sw.js';
// Set when the admin turns alerts off here, so the next page load doesn't
// subscribe this browser again (its permission stays granted).
const OFF_KEY = 'phumsang_admin_push_off';

export const isPushSupported = () =>
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

// 'unsupported' | 'default' (not asked yet) | 'granted' | 'denied' (blocked)
export const permissionState = () => (isPushSupported() ? Notification.permission : 'unsupported');

const urlBase64ToUint8Array = (base64) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const registration = async () => {
  await navigator.serviceWorker.register(SW_URL, { scope: '/' });
  return navigator.serviceWorker.ready;
};

// Same key? (A changed server key needs a fresh subscription.)
const sameKey = (sub, key) => {
  const current = sub.options?.applicationServerKey;
  if (!current) return true;
  const a = new Uint8Array(current);
  return a.length === key.length && a.every((v, i) => v === key[i]);
};

// Subscribe this browser and register it with the backend for the logged-in
// admin. Returns the subscription.
const register = async () => {
  const res = await getPushPublicKey();
  if (!res.data?.enabled || !res.data.publicKey) {
    throw Object.assign(new Error('Push alerts are not set up on the server yet.'), { refused: true });
  }
  const key = urlBase64ToUint8Array(res.data.publicKey);

  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  await subscribePush(sub.toJSON());
  return sub;
};

// Overlapping calls share one run: two at once would each create a
// subscription and leave this browser registered twice.
let registering = null;
const subscribeAndSave = () => {
  registering ??= register().finally(() => {
    registering = null;
  });
  return registering;
};

// Call from a click: Chrome blocks or hides permission prompts that pop up on their own.
export const enablePush = async () => {
  if (!isPushSupported()) return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  localStorage.removeItem(OFF_KEY);
  await subscribeAndSave();
  return 'granted';
};

// Silent, on every app load: if this device already allowed alerts, make sure
// its subscription is current and linked to whoever is logged in now.
// Returns { on, error }. `on` is false when the server refused the device; if
// the server just couldn't be reached, the browser's own state stands.
export const syncPush = async () => {
  if (permissionState() !== 'granted' || localStorage.getItem(OFF_KEY)) return { on: false, error: '' };
  try {
    await subscribeAndSave();
    return { on: true, error: '' };
  } catch (err) {
    const refused = err?.refused || (err?.statusCode >= 400 && err.statusCode < 500);
    return {
      on: refused ? false : await isSubscribed(),
      error: `Could not register this device for alerts: ${err?.message || 'unknown error'}`,
    };
  }
};

// Send a test alert to this device. Registers it again first, which repairs a
// registration the server has lost. Throws with the reason if it wasn't sent.
export const testPush = async () => {
  const sub = await subscribeAndSave();
  await sendPushTest(sub.endpoint);
};

// Stop alerts on this device: toggle off (remember: true keeps them off on
// later visits), or logout on a shared device (back on at the next sign-in).
export const disablePush = async ({ remember = false } = {}) => {
  if (!isPushSupported()) return;
  if (remember) localStorage.setItem(OFF_KEY, '1');
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  const sub = reg && (await reg.pushManager.getSubscription());
  if (!sub) return;
  try {
    await unsubscribePush(sub.endpoint);
  } finally {
    await sub.unsubscribe();
  }
};

// Is this exact browser currently subscribed?
export const isSubscribed = async () => {
  if (!isPushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  return !!(reg && (await reg.pushManager.getSubscription()));
};
