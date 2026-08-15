import { useEffect, useState } from 'react';
import { getOwnerBookings, getOwnerBookingHistory } from '../../api/ownerApi';

export default function useOwnerBookingById(bookingObjectId) {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([getOwnerBookings(), getOwnerBookingHistory()])
      .then(([activeRes, historyRes]) => {
        const all = [...(activeRes.data || []), ...(historyRes.data || [])];
        const match = all.find((b) => b._id === bookingObjectId) || null;
        setBooking(match);
        if (!match) setError('Booking not found, or it does not belong to your account.');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [bookingObjectId]);

  return { booking, loading, error };
}
