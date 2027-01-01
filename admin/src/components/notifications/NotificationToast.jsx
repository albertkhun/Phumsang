import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { toast as show } from '../ui';
import { notificationLink } from './NotificationItem';
import BookingAlertSummary, { SourceTag } from './BookingAlertSummary';

// A message the instant a new notification arrives over the socket.
export default function NotificationToast() {
  const { toast: n, dismissToast, markRead } = useNotifications();
  const navigate = useNavigate();
  const shown = useRef(null);

  useEffect(() => {
    if (!n || shown.current === n._id) return;
    shown.current = n._id;
    dismissToast(); // from here on the message keeps its own clock
    const isBooking = n.type === 'booking.confirmed';
    const link = notificationLink(n);
    show(n.title, {
      content: (
        <>
          {isBooking ? (
            <>
              {n.data?.source === 'offline' && <SourceTag source="offline" />}
              <BookingAlertSummary d={n.data || {}} compact />
            </>
          ) : (
            <p className="text-ink-700">{n.message}</p>
          )}
          <span className="mt-1.5 inline-block font-medium text-lake-700">
            {n.entity?.kind === 'application' ? 'View application' : n.entity?.kind === 'owner' ? 'View owner' : 'View booking'}
          </span>
        </>
      ),
      onOpen: () => {
        markRead(n._id);
        if (link) navigate(link);
      },
    });
  }, [n, dismissToast, markRead, navigate]);

  return null;
}
