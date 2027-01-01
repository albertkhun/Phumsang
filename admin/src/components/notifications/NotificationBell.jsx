import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Popover } from '@base-ui/react/popover';
import { useNotifications } from '../../context/NotificationContext';
import NotificationItem from './NotificationItem';
import PushAlertsToggle from './PushAlertsToggle';
import Icon from '../common/Icon';

export default function NotificationBell() {
  const { items, unreadCount, connected, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, location.search]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} className="press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-700 hover:bg-wash-200 hover:text-ink-900 data-[popup-open]:bg-wash-200">
        <Icon name="notifications" size={24} />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-bad px-1 text-[0.6875rem] font-semibold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup className="popover flex max-h-[min(36rem,var(--available-height))] w-[min(25rem,calc(100vw-1rem))] flex-col overflow-hidden">
            <div className="flex min-h-[3.25rem] shrink-0 items-center justify-between gap-3 px-4">
              <Popover.Title className="text-base font-semibold">
                Notifications
                {!connected && <span className="ml-2 text-xs font-normal text-warn">Reconnecting…</span>}
              </Popover.Title>
              {unreadCount > 0 && (
                <button type="button" onClick={markAllRead} className="btn-quiet -mr-2 !px-2 text-lake-700 hover:text-lake-800">
                  Mark all read
                </button>
              )}
            </div>

            <PushAlertsToggle variant="strip" />

            <div className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain border-t border-line">
              {items.length === 0 && <p className="px-4 py-10 text-center text-ink-500">No notifications yet</p>}
              {items.slice(0, 8).map((n) => (
                <NotificationItem key={n._id} n={n} compact onOpen={(x) => !x.readAt && markRead(x._id)} />
              ))}
            </div>

            <Link to="/notifications" onClick={() => setOpen(false)} className="row flex min-h-[44px] shrink-0 items-center justify-center border-t border-line px-4 font-medium text-lake-700">
              All notifications
            </Link>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
