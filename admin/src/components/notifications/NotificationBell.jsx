import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from './NotificationItem';

export default function NotificationBell({ mobile = false }) {
  const { items, unreadCount, connected, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const panelPos = mobile ? 'fixed inset-x-3 top-14' : 'absolute left-0 top-full mt-2 w-96';

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        className="relative rounded-full p-2 text-ink-700 hover:bg-lake-50"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className={`${panelPos} z-50 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-ink-500/15`}>
          <div className="flex items-center justify-between border-b border-ink-500/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-ink-900">Notifications</p>
              <span
                title={connected ? 'Live' : 'Reconnecting…'}
                className={`h-2 w-2 rounded-full ${connected ? 'bg-green-500' : 'bg-amber-400'}`}
              />
            </div>
            <button
              onClick={markAllRead}
              disabled={!unreadCount}
              className="text-xs font-medium text-lake-700 disabled:text-ink-500/50"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-96 divide-y divide-ink-500/10 overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-500">No notifications yet</p>}
            {items.slice(0, 8).map((n) => (
              <NotificationItem key={n._id} n={n} compact onOpen={(x) => !x.readAt && markRead(x._id)} />
            ))}
          </div>

          <Link
            to="/notifications"
            className="block border-t border-ink-500/10 px-4 py-3 text-center text-sm font-medium text-lake-700 hover:bg-lake-50"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}