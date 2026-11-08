import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { notificationLink } from './NotificationItem';

// Small pop-up shown the instant a new notification arrives.
export default function NotificationToast() {
  const { toast, dismissToast, markRead } = useNotifications();
  const navigate = useNavigate();
  if (!toast) return null;

  const go = () => {
    markRead(toast._id);
    dismissToast();
    const link = notificationLink(toast);
    if (link) navigate(link);
  };

  return (
    <div className="fixed right-4 top-4 z-[60] w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white p-4 shadow-2xl ring-1 ring-lake-600/30">
      <div className="flex items-start justify-between gap-2">
        <button onClick={go} className="text-left">
          <p className="text-sm font-semibold text-ink-900">{toast.title}</p>
          <p className="mt-1 text-xs text-ink-700">{toast.message}</p>
          <p className="mt-2 text-xs font-medium text-lake-700">View booking &rarr;</p>
        </button>
        <button onClick={dismissToast} aria-label="Dismiss" className="text-ink-500 hover:text-ink-900">
          &times;
        </button>
      </div>
    </div>
  );
}