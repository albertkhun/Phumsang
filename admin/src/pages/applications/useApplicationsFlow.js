import { useEffect, useState } from 'react';
import { listApplications, approveApplication, rejectApplication } from '../../api/adminApi';

export default function useApplicationsFlow() {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actingId, setActingId] = useState(null);

  const load = () => {
    setLoading(true);
    listApplications(statusFilter === 'all' ? undefined : statusFilter)
      .then((res) => setApplications(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [statusFilter]);

  const handleApprove = async (id) => {
    setActingId(id);
    try {
      await approveApplication(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id) => {
    setActingId(id);
    try {
      await rejectApplication(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  return {
    statusFilter,
    setStatusFilter,
    applications,
    loading,
    error,
    actingId,
    handleApprove,
    handleReject,
  };
}
