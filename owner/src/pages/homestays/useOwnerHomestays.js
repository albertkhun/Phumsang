import { useCallback, useEffect, useState } from 'react';
import { getMyHomestays } from '../../api/ownerApi';

export default function useOwnerHomestays() {
  const [homestays, setHomestays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getMyHomestays()
      .then((res) => setHomestays(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  return { homestays, loading, error, reload: load };
}
