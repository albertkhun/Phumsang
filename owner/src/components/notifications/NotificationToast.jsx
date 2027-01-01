import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { notificationLink, stayLine } from './NotificationItem';
import { inr, formatPhone } from '../../utils/format';
import Icon from '../common/Icon';

export default function NotificationToast() {
  const { toast, dismissToast, markRead } = useNotifications();
  const navigate = useNavigate();
  if (!toast) return null;
  const d = toast.data || {};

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
      className="fixed right-4 top-4 z-[60] w-[352px] max-w-[calc(100vw-32px)] animate-rise rounded-xl border border-line bg-white p-4 shadow-lift"
    >
      <div className="flex items-start justify-between gap-2">
        <button onClick={go} className="min-w-0 flex-1 text-left">
          <p className="text-sm font-medium text-ink-900">{toast.title}</p>
          {d.bookingId ? (
            <div className="mt-1 space-y-0.5 text-xs leading-5 text-ink-700">
              <p>
                <span className="text-ink-900">{d.customerName}</span> · {formatPhone(d.phone)}
              </p>
              <p>{d.homestayName}</p>
              <p>{stayLine(d)}</p>
              {toast.type === 'booking.confirmed' && <p>Collect {inr(d.remainingAmount)} at the homestay</p>}
            </div>
          ) : (
            <p className="mt-1 text-xs leading-5 text-ink-700">{toast.message}</p>
          )}
          <p className="mt-2 text-xs font-medium text-lake-800">View booking</p>
        </button>
        <button
          onClick={dismissToast}
          aria-label="Dismiss"
          className="tap -mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-sand-100 hover:text-ink-900"
        >
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}
