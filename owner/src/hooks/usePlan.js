import { useCallback, useEffect, useState } from 'react';
import { getSubscription } from '../api/ownerApi';
import { useAuth } from '../context/AuthContext';

// The owner's plan, with prices and billing history from /owner/subscription.
// Until that loads, isPro falls back to the plan on the signed-in account.
export default function usePlan() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const refresh = useCallback(
    () =>
      getSubscription()
        .then((res) => {
          setData(res.data);
          setError('');
          return res.data;
        })
        .catch((err) => {
          setError(err.message);
          return null;
        }),
    []
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const isPro = data ? data.isPro : user?.plan === 'pro';
  return {
    data,
    isPro,
    // Basic owners can add their first homestay only; more needs Pro.
    canAddHomestay: isPro || !data || data.homestays.length === 0,
    hadPro: !!data?.hadPro,
    loading: !data && !error,
    error,
    refresh,
  };
}
