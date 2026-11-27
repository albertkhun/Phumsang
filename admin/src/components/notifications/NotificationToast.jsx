import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { notificationLink } from './NotificationItem';
import BookingAlertSummary, { SourceBadge } from './BookingAlertSummary';

// Pop-up shown the instant a new notification arrives over the socket.
export default function NotificationToast() {
  const { toast, dismissToast, markRead } = useNotifications();
  const navigate = useNavigate();
  if (!toast) return null;

  const isBooking = toast.type === 'booking.confirmed';

  const go = () => {
    markRead(toast._id);
    dismissToast();
    const link = notificationLink(toast);
    if (link) navigate(link);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 top-4 z-[60] w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl bg-white p-4 shadow-2xl ring-1 ring-lake-600/30"
    >
      <div className="flex items-start justify-between gap-2">
        <button onClick={go} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold text-ink-900">{toast.title}</p>
            {isBooking && <SourceBadge source={toast.data?.source} />}
          </div>
          {isBooking ? (
            <BookingAlertSummary d={toast.data || {}} compact />
          ) : (
            <p className="mt-1 text-xs text-ink-700">{toast.message}</p>
          )}
          <p className="mt-2 text-xs font-medium text-lake-700">
            {toast.entity?.kind === 'application' ? 'View application' : toast.entity?.kind === 'owner' ? 'View owner' : 'View booking'} &rarr;
          </p>
        </button>
        <button onClick={dismissToast} aria-label="Dismiss" className="text-lg leading-none text-ink-500 hover:text-ink-900">
          &times;
        </button>
      </div>
    </div>
  );
}
