import { useEffect, useState, useCallback } from 'react';
import { getDashboard, getMyHomestays } from '../../api/ownerApi';

export default function useDashboardData() {
  const [data, setData] = useState(null);
  const [homestays, setHomestays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    Promise.all([getDashboard(), getMyHomestays()])
      .then(([dashboardRes, homestaysRes]) => {
        setData(dashboardRes.data);
        setHomestays(homestaysRes.data || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  // "Needs Attention" is derived from real backend data only - homestays the
  // owner has set inactive (not visible to guests) is the one real,
  // available actionable signal from the current API surface.
  const inactiveHomestays = homestays.filter((h) => h.status === 'inactive');

  const todaysBookings = (data?.upcomingBookings || []).filter((b) => {
    const today = new Date().toISOString().slice(0, 10);
    return b.slots?.some((s) => s.date === today);
  });

  return { data, homestays, inactiveHomestays, todaysBookings, loading, error, reload: load };
}
