import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from './NotificationItem';
import PushAlertsToggle from './PushAlertsToggle';
import Icon from '../common/Icon';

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

  const panelPos = mobile ? 'fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.75rem)]' : 'absolute right-0 top-full mt-2 w-96';

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 transition-colors hover:bg-sand-100 hover:text-ink-900"
      >
        <Icon name="notifications" size={22} />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-lake-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className={`${panelPos} z-50 animate-rise overflow-hidden rounded-xl border border-line bg-white shadow-lift`}>
          <div className="flex h-12 items-center justify-between border-b border-line px-4">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-ink-900">Notifications</p>
              <span
                title={connected ? 'Live' : 'Reconnecting…'}
                className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-green-600' : 'bg-amber-400'}`}
              />
            </div>
            <button
              onClick={markAllRead}
              disabled={!unreadCount}
              className="text-xs font-medium text-lake-800 hover:underline disabled:text-ink-300 disabled:no-underline"
            >
              Mark all read
            </button>
          </div>

          <PushAlertsToggle variant="strip" />

          <div className="max-h-[min(24rem,60dvh)] divide-y divide-line overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-500">No notifications yet</p>}
            {items.slice(0, 8).map((n) => (
              <NotificationItem key={n._id} n={n} compact onOpen={(x) => !x.readAt && markRead(x._id)} />
            ))}
          </div>

          <Link
            to="/notifications"
            className="block border-t border-line px-4 py-3 text-center text-sm font-medium text-lake-800 transition-colors hover:bg-sand-50"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}