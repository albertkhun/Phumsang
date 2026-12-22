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
    // One request: the dashboard now carries the homestay list and the
    // 14-day occupancy. The extra call is only for a backend not yet updated.
    getDashboard()
      .then(async (dashboardRes) => {
        const list = dashboardRes.data?.homestays || (await getMyHomestays()).data;
        setData(dashboardRes.data);
        setHomestays(list || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  // "Needs Attention" is derived from real backend data only - homestays the
  // owner has set inactive (not visible to guests) is the one real,
  // available actionable signal from the current API surface.
  const inactiveHomestays = homestays.filter((h) => h.status === 'inactive');

  // Every stay with a slot today (India time), straight from the server —
  // not filtered out of the short "upcoming" list, which can miss some.
  const todaysBookings = data?.todaysBookings || [];

  return { data, homestays, inactiveHomestays, todaysBookings, loading, error, reload: load };
}
