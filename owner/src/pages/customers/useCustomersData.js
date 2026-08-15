import { useEffect, useState } from 'react';
import { getOwnerCustomers } from '../../api/ownerApi';

export default function useCustomersData() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getOwnerCustomers()
      .then((res) => setCustomers(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return { customers, loading, error };
}
