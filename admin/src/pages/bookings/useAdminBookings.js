import { useEffect, useState } from 'react';
import { listAllBookings } from '../../api/adminApi';

export default function useAdminBookings() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    listAllBookings(statusFilter === 'all' ? undefined : statusFilter)
      .then((res) => setBookings(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return { statusFilter, setStatusFilter, bookings, loading, error };
}
