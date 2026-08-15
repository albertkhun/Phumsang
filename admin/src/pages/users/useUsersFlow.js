import { useEffect, useState } from 'react';
import { listUsers, setUserStatus } from '../../api/adminApi';

export default function useUsersFlow() {
  const [roleFilter, setRoleFilter] = useState('all');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  const load = () => {
    setLoading(true);
    listUsers(roleFilter === 'all' ? undefined : roleFilter)
      .then((res) => setUsers(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [roleFilter]);

  const toggleActive = async (user) => {
    setTogglingId(user._id);
    try {
      await setUserStatus(user._id, !user.isActive);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingId(null);
    }
  };

  return { roleFilter, setRoleFilter, users, loading, error, togglingId, toggleActive };
}
