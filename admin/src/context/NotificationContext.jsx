import { createContext, useCallback, useContext, useEffect, useRef, useState, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { API_URL } from '../api/apiClient';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../api/notificationApi';
import { enablePush as enablePushOnDevice, disablePush, isSubscribed, permissionState, syncPush, testPush } from '../push/pushClient';

const NotificationContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api\/?$/, '');
const PAGE = 20;

// Merge by _id, newest first, no duplicates.
const merge = (current, incoming) => {
  const map = new Map(current.map((n) => [n._id, n]));
  incoming.forEach((n) => map.set(n._id, { ...map.get(n._id), ...n }));
  return [...map.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

export function NotificationProvider({ children }) {
  const { isAdmin } = useAuth(); // Phase 1: admin only. Swap for a role check to enable owners.
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [connected, setConnected] = useState(false);
  const toastTimer = useRef(null);
  const navigate = useNavigate();
  // Phone/laptop system notifications on THIS device:
  // 'unsupported' | 'default' | 'granted' | 'denied', plus whether it is on.
  const [pushPermission, setPushPermission] = useState(permissionState);
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState('');
  const [pushTestSent, setPushTestSent] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await listNotifications({ limit: PAGE });
      setItems((prev) => merge(prev, res.data.items));
      setUnreadCount(res.data.unreadCount);
      setHasMore((prev) => prev || res.data.hasMore);
    } catch {
      /* keep stale state; socket / next poll will retry */
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!items.length) return;
    setLoading(true);
    try {
      const res = await listNotifications({
        limit: PAGE,
        before: items[items.length - 1].createdAt,
      });
      setItems((prev) => merge(prev, res.data.items));
      setHasMore(res.data.hasMore);
    } finally {
      setLoading(false);
    }
  }, [items]);

  const markRead = useCallback(async (id) => {
    setItems((prev) => prev.map((n) => (n._id === id && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n)));
    try {
      const res = await markNotificationRead(id);
      setUnreadCount(res.data.unreadCount);
    } catch {
      refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      refresh();
    }
  }, [refresh]);

  const dismissToast = useCallback(() => setToast(null), []);

  // Must be called from a click (Chrome hides prompts that open on their own).
  const enablePush = useCallback(async () => {
    setPushBusy(true);
    setPushError('');
    setPushTestSent(false);
    try {
      const result = await enablePushOnDevice();
      setPushPermission(permissionState());
      setPushOn(result === 'granted');
    } catch (err) {
      setPushError(err?.message || 'Could not turn on alerts on this device.');
    } finally {
      setPushBusy(false);
    }
  }, []);

  const turnOffPush = useCallback(async () => {
    setPushBusy(true);
    setPushError('');
    setPushTestSent(false);
    try {
      await disablePush({ remember: true });
      setPushOn(false);
    } catch (err) {
      setPushError(err?.message || 'Could not turn off alerts on this device.');
      setPushOn(await isSubscribed().catch(() => true));
    } finally {
      setPushBusy(false);
    }
  }, []);

  const sendTestPush = useCallback(async () => {
    setPushBusy(true);
    setPushError('');
    setPushTestSent(false);
    try {
      await testPush();
      setPushTestSent(true);
    } catch (err) {
      setPushError(err?.message || 'Could not send a test alert.');
    } finally {
      setPushBusy(false);
    }
  }, []);

  // Keep this device's push subscription linked to the logged-in admin, and
  // route in place when a system notification is tapped while the app is open.
  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    syncPush()
      .then(({ on, error }) => {
        if (cancelled) return;
        setPushOn(on);
        setPushError(error);
      })
      .catch(() => {});

    const onMessage = (e) => {
      if (e.data?.type !== 'push:navigate' || !e.data.url) return;
      const u = new URL(e.data.url, window.location.origin);
      if (u.origin === window.location.origin) navigate(`${u.pathname}${u.search}${u.hash}`);
    };
    const onVisible = () => setPushPermission(permissionState()); // user may change it in site settings
    navigator.serviceWorker?.addEventListener('message', onMessage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      navigator.serviceWorker?.removeEventListener('message', onMessage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAdmin, navigate]);

  // Initial load + realtime socket (authenticated with the admin JWT).
  useEffect(() => {
    if (!isAdmin) return undefined;
    setLoading(true);
    refresh().finally(() => setLoading(false));

    const socket = io(SOCKET_URL, {
      auth: { token: localStorage.getItem('stayloktak_admin_token') },
      // Polling first, then upgrade to WebSocket when the path allows it.
      // Vercel's /socket.io proxy cannot upgrade, so websocket-first would
      // never connect there; a direct HTTPS API (tunnel) still upgrades.
      transports: ['polling', 'websocket'],
    });
    // The mount already loaded the list: only catch up after a reconnect,
    // when alerts may have been missed while offline.
    let connectedBefore = false;
    let live = false;
    socket.on('connect', () => {
      setConnected(true);
      live = true;
      if (connectedBefore) refresh();
      connectedBefore = true;
    });
    socket.on('disconnect', () => {
      setConnected(false);
      live = false;
    });
    socket.on('notification:new', ({ notification, unreadCount: count }) => {
      setItems((prev) => merge(prev, [notification]));
      setUnreadCount(count);
      setToast(notification);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 8000);
    });

    // Safety net if the socket can't stay connected (proxies, serverless hosting).
    // While it is live, new alerts arrive over it.
    const poll = setInterval(() => {
      if (!live) refresh();
    }, 60000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(poll);
      clearTimeout(toastTimer.current);
      window.removeEventListener('focus', onFocus);
      socket.disconnect();
    };
  }, [isAdmin, refresh]);

  // Same object until something in it changes, so consumers don't re-render
  // every time the provider does.
  const value = useMemo(
    () => ({
      items, unreadCount, hasMore, loading, connected, toast, dismissToast, loadMore, markRead, markAllRead,
      push: { permission: pushPermission, on: pushOn, busy: pushBusy, error: pushError, testSent: pushTestSent, enable: enablePush, disable: turnOffPush, test: sendTestPush },
    }),
    [items, unreadCount, hasMore, loading, connected, toast, dismissToast, loadMore, markRead, markAllRead, pushPermission, pushOn, pushBusy, pushError, pushTestSent, enablePush, turnOffPush, sendTestPush]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
};