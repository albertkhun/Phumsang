import { useEffect, useState } from 'react';
import { getOwnerBookings } from '../../api/ownerApi';

export default function useBookingsData() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getOwnerBookings()
      .then((res) => setBookings(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return { bookings, loading, error };
}
