import { useEffect, useState } from 'react';
import { getOwnerBookingHistory } from '../../api/ownerApi';

export default function useHistoryData() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getOwnerBookingHistory()
      .then((res) => setBookings(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return { bookings, loading, error };
}
