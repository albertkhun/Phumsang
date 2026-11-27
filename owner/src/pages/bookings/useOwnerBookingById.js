import { useEffect, useState } from 'react';
import { getOwnerBooking } from '../../api/ownerApi';

// One booking at one of the owner's homestays (404s for anyone else's).
export default function useOwnerBookingById(bookingObjectId) {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getOwnerBooking(bookingObjectId)
      .then((res) => {
        if (!cancelled) setBooking(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setBooking(null);
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookingObjectId]);

  return { booking, loading, error };
}
