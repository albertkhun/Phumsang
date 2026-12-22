import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { notificationLink } from './NotificationItem';
import BookingAlertSummary, { SourceBadge } from './BookingAlertSummary';
import Icon from '../common/Icon';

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
      className="fixed right-4 top-[calc(env(safe-area-inset-top)+1rem)] z-[60] w-[22rem] max-w-[calc(100vw-2rem)] animate-rise rounded-xl border border-line bg-white p-4 shadow-lift"
    >
      <div className="flex items-start justify-between gap-2">
        <button onClick={go} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-medium text-ink-900">{toast.title}</p>
            {isBooking && <SourceBadge source={toast.data?.source} />}
          </div>
          {isBooking ? (
            <BookingAlertSummary d={toast.data || {}} compact />
          ) : (
            <p className="mt-1 text-xs text-ink-700">{toast.message}</p>
          )}
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-lake-800">
            {toast.entity?.kind === 'application' ? 'View application' : toast.entity?.kind === 'owner' ? 'View owner' : 'View booking'}
            <Icon name="chevron_right" size={16} />
          </p>
        </button>
        <button onClick={dismissToast} aria-label="Dismiss" className="btn-ghost -mr-2 -mt-2 h-9 w-9 shrink-0 px-0">
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}
