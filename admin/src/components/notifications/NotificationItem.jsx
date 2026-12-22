import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { timeAgo } from '../../utils/format';
import BookingAlertSummary, { SourceBadge } from './BookingAlertSummary';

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
      onClick={open}
      className={`block w-full px-4 py-3 text-left transition-colors hover:bg-sand-50 ${unread ? 'bg-lake-50/50' : 'bg-white'}`}
    >
      <div className="flex items-start gap-3">
        <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${unread ? 'bg-lake-800' : 'bg-transparent'}`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <p className="text-sm font-medium text-ink-900">{n.title}</p>
              {isBooking && !compact && <SourceBadge source={d.source} />}
            </div>
            <span className="meta shrink-0">{timeAgo(n.createdAt)}</span>
          </div>

          {isBooking ? (
            <BookingAlertSummary d={d} compact={compact} />
          ) : (
            <p className="mt-1 text-xs text-ink-700">{n.message}</p>
          )}
        </div>
      </div>
    </button>
  );
}

// Redraw only when this notification (or the layout) changes, not on every
// new arrival. onOpen is a fresh arrow each render but always calls the
// provider's stable markRead, so it is left out of the comparison.
export default memo(NotificationItem, (prev, next) => prev.n === next.n && prev.compact === next.compact);
