import { useEffect, useState } from 'react';
import { listAllHomestays, setHomestayStatus } from '../../api/adminApi';

export default function useHomestaysFlow() {
  const [homestays, setHomestays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  const load = () => {
    setLoading(true);
    listAllHomestays()
      .then((res) => setHomestays(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const toggleStatus = async (homestay) => {
    setTogglingId(homestay._id);
    try {
      const nextStatus = homestay.status === 'active' ? 'inactive' : 'active';
      await setHomestayStatus(homestay._id, nextStatus);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingId(null);
    }
  };

  return { homestays, loading, error, togglingId, toggleStatus };
}
