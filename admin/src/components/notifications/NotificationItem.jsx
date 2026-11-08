import { useNavigate } from 'react-router-dom';
import { inr, timeAgo } from '../../utils/format';

// Where a notification leads. Extend per type as new events are added.
export const notificationLink = (n) =>
  n.entity?.kind === 'booking' ? `/bookings/${encodeURIComponent(n.entity.id)}` : null;

export default function NotificationItem({ n, onOpen, compact = false }) {
  const navigate = useNavigate();
  const d = n.data || {};
  const unread = !n.readAt;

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
            <p className="text-sm font-semibold text-ink-900">{n.title}</p>
            <span className="shrink-0 text-xs text-ink-500">{timeAgo(n.createdAt)}</span>
          </div>

          {n.type === 'booking.confirmed' ? (
            <div className="mt-1 text-xs text-ink-700">
              <p>
                <span className="font-medium">{d.customerName}</span> &middot; {d.phone}
              </p>
              <p>
                {d.homestayName} &middot; <span className="font-semibold text-lake-700">{d.bookingId}</span>
              </p>
              {!compact && (
                <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-white p-2 text-center ring-1 ring-ink-500/10">
                  <div>
                    <p className="text-[10px] uppercase text-ink-500">Total</p>
                    <p className="font-semibold">{inr(d.totalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-ink-500">Advance paid</p>
                    <p className="font-semibold text-green-700">{inr(d.advancePaid)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-ink-500">Pay to owner</p>
                    <p className="font-semibold text-amber-700">{inr(d.remainingAmount)}</p>
                  </div>
                </div>
              )}
              {compact && (
                <p className="mt-0.5">
                  Total {inr(d.totalAmount)} &middot; Advance {inr(d.advancePaid)} &middot; Owner {inr(d.remainingAmount)}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs text-ink-700">{n.message}</p>
          )}
        </div>
      </div>
    </button>
  );
}