import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { API_URL } from '../api/apiClient';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../api/notificationApi';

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
    socket.on('connect', () => {
      setConnected(true);
      refresh(); // catch up on anything missed while disconnected
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('notification:new', ({ notification, unreadCount: count }) => {
      setItems((prev) => merge(prev, [notification]));
      setUnreadCount(count);
      setToast(notification);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 8000);
    });

    // Safety net if the socket can't stay connected (proxies, serverless hosting).
    const poll = setInterval(refresh, 60000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(poll);
      clearTimeout(toastTimer.current);
      window.removeEventListener('focus', onFocus);
      socket.disconnect();
    };
  }, [isAdmin, refresh]);

  return (
    <NotificationContext.Provider
      value={{ items, unreadCount, hasMore, loading, connected, toast, dismissToast, loadMore, markRead, markAllRead }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
};