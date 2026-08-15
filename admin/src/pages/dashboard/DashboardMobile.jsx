import { Link } from 'react-router-dom';
import useAdminDashboard from './useAdminDashboard';
import Loader from '../../components/common/Loader';

export default function DashboardMobile() {
  const { data, loading, error } = useAdminDashboard();

  if (loading) return <Loader label="Loading dashboard..." />;
  if (error) return <p className="p-5 text-red-600">{error}</p>;

  const stats = [
    { label: 'Homestays', value: data.totalHomestays },
    { label: 'Active', value: data.activeHomestays },
    { label: 'Bookings', value: data.totalBookings },
    { label: 'Confirmed', value: data.confirmedBookings },
    { label: 'Users', value: data.totalUsers },
    { label: 'Owners', value: data.totalOwners },
  ];

  return (
    <div className="px-5 py-5">
      <h1 className="font-display text-2xl text-ink-900">Admin Dashboard</h1>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <p className="text-xs text-ink-500">{s.label}</p>
            <p className="mt-1 font-display text-2xl text-ink-900">{s.value}</p>
          </div>
        ))}
      </div>

      {data.pendingApplications > 0 && (
        <Link to="/applications" className="card mt-4 block p-4">
          <p className="font-display text-base text-ink-900">
            {data.pendingApplications} pending application(s)
          </p>
          <p className="mt-1 text-xs text-ink-500">Tap to review</p>
        </Link>
      )}
    </div>
  );
}
