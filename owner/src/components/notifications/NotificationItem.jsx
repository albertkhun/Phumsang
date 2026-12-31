import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { inr, fmtDate, formatPhone, timeAgo } from '../../utils/format';

// Owners see booking details only — no WhatsApp/SMS actions (admin handles messaging).
export const notificationLink = (n) => (n.data?.bookingId ? `/bookings?q=${encodeURIComponent(n.data.bookingId)}` : null);

export const stayLine = (d) => {
  if (!d.checkIn) return '';
  const dates = d.checkOut ? `${fmtDate(d.checkIn, true)} → ${fmtDate(d.checkOut, true)}` : fmtDate(d.checkIn, true);
  return [d.stayType, dates, d.guestCount ? `${d.guestCount} guest${d.guestCount === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ');
};

function NotificationItem({ n, onOpen, compact = false }) {
  const navigate = useNavigate();
  const d = n.data || {};
  const unread = !n.readAt;
  const cancelled = n.type === 'booking.cancelled';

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
          <div className="flex items-baseline justify-between gap-2">
            <p className={`text-sm font-medium ${cancelled ? 'text-red-700' : 'text-ink-900'}`}>{n.title}</p>
            <span className="meta shrink-0">{timeAgo(n.createdAt)}</span>
          </div>
          {d.bookingId ? (
            <div className="mt-1 space-y-0.5 text-xs leading-5 text-ink-700">
              <p>
                <span className="text-ink-900">{d.customerName}</span>{d.phone && ` · ${formatPhone(d.phone)}`}
              </p>
              <p>
                {d.homestayName} · <span className="font-mono text-ink-900">{d.bookingId}</span>
              </p>
              <p>{stayLine(d)}</p>
              {!compact && !cancelled && (
                <p>
                  Advance {inr(d.advancePaid)} paid online · collect <span className="text-ink-900">{inr(d.remainingAmount)}</span> at
                  the homestay
                  {d.discountAmount ? ` (coupon −${inr(d.discountAmount)})` : ''}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs leading-5 text-ink-700">{n.message}</p>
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
