import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { timeAgo } from '../../utils/format';
import BookingAlertSummary, { SourceTag } from './BookingAlertSummary';

// Where a notification leads. Extend per type as new events are added.
export const notificationLink = (n) => {
  const kind = n.entity?.kind;
  const id = n.entity?.id;
  if (kind === 'booking') return `/bookings/${encodeURIComponent(id)}`;
  if (kind === 'application') return `/applications?open=${encodeURIComponent(id)}`;
  if (kind === 'owner') return `/owners/${encodeURIComponent(id)}`;
  return null;
};

function NotificationItem({ n, onOpen, compact = false }) {
  const navigate = useNavigate();
  const d = n.data || {};
  const unread = !n.readAt;
  const isBooking = n.type === 'booking.confirmed';

  const open = () => {
    onOpen?.(n);
    const link = notificationLink(n);
    if (link) navigate(link);
  };

  return (
    <button
      type="button"
      onClick={open}
      className="row block w-full px-4 py-3 text-left md:px-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className={unread ? 'font-semibold text-ink-900' : 'text-ink-700'}>
          {unread && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-bad" role="img" aria-label="Unread" />}
          {n.title}
          {isBooking && d.source === 'offline' && <span className="ml-2"><SourceTag source={d.source} /></span>}
        </p>
        <span className="sub shrink-0">{timeAgo(n.createdAt)}</span>
      </div>
      {isBooking ? <BookingAlertSummary d={d} compact={compact} /> : <p className="mt-0.5 text-ink-700">{n.message}</p>}
    </button>
  );
}

// Redraw only when this notification (or the layout) changes, not on every
// new arrival. onOpen is a fresh arrow each render but always calls the
// provider's stable markRead, so it is left out of the comparison.
export default memo(NotificationItem, (prev, next) => prev.n === next.n && prev.compact === next.compact);
