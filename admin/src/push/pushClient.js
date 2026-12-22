// Web Push for the admin panel: Chrome system notifications on this device,
// delivered even when the panel is closed. Free (browser push service +
// our own VAPID keys); see backend/src/services/pushService.js.
import { getPushPublicKey, subscribePush, unsubscribePush } from '../api/notificationApi';

const SW_URL = '/sw.js';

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

// Subscribe this browser and register it with the backend for the logged-in admin.
const subscribeAndSave = async () => {
  const res = await getPushPublicKey();
  if (!res.data?.enabled || !res.data.publicKey) throw new Error('Push alerts are not set up on the server yet.');
  const key = urlBase64ToUint8Array(res.data.publicKey);

  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  await subscribePush(sub.toJSON());
  return 'granted';
};

// Call from a click: Chrome blocks or hides permission prompts that pop up on their own.
export const enablePush = async () => {
  if (!isPushSupported()) return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  return subscribeAndSave();
};

// Silent, on every app load: if this device already allowed alerts, make sure
// its subscription is current and linked to whoever is logged in now.
export const syncPush = async () => {
  if (permissionState() !== 'granted') return permissionState();
  try {
    return await subscribeAndSave();
  } catch {
    return 'granted';
  }
};

// Stop alerts on this device (toggle off, or logout on a shared device).
export const disablePush = async () => {
  if (!isPushSupported()) return;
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
