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

export default function NotificationItem({ n, onOpen, compact = false }) {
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
      className={`block w-full px-4 py-3 text-left transition hover:bg-lake-50 ${unread ? 'bg-lake-50/60' : 'bg-white'}`}
    >
      <div className="flex items-start gap-2">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${unread ? 'bg-lake-600' : 'bg-transparent'}`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <p className="text-sm font-semibold text-ink-900">{n.title}</p>
              {isBooking && !compact && <SourceBadge source={d.source} />}
            </div>
            <span className="shrink-0 text-xs text-ink-500">{timeAgo(n.createdAt)}</span>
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
