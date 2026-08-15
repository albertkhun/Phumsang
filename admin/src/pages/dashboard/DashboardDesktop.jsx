import { Link } from 'react-router-dom';
import useAdminDashboard from './useAdminDashboard';
import Loader from '../../components/common/Loader';

export default function DashboardDesktop() {
  const { data, loading, error } = useAdminDashboard();

  if (loading) return <Loader label="Loading dashboard..." />;
  if (error) return <p className="p-10 text-red-600">{error}</p>;

  const stats = [
    { label: 'Total Homestays', value: data.totalHomestays, tag: `${data.activeHomestays} active` },
    { label: 'Total Bookings', value: data.totalBookings, tag: `${data.confirmedBookings} confirmed` },
    { label: 'Total Users', value: data.totalUsers, tag: `${data.totalOwners} owners` },
  ];

  return (
    <div className="px-10 py-8">
      <h1 className="font-display text-3xl font-bold text-ink-900">Dashboard Overview</h1>
      <p className="mt-1 text-ink-500">Platform-wide overview.</p>

      <div className="mt-8 grid grid-cols-3 gap-6">
        {stats.map((s) => (
          <div key={s.label} className="card p-6">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lake-50 text-lake-700">
                <DotIcon className="h-5 w-5" />
              </div>
              <span className="chip chip-available">{s.tag}</span>
            </div>
            <p className="mt-4 text-sm text-ink-500">{s.label}</p>
            <p className="mt-1 font-display text-3xl font-bold text-ink-900">{s.value}</p>
          </div>
        ))}
      </div>

      {data.pendingApplications > 0 && (
        <Link
          to="/applications"
          className="card mt-8 flex items-center justify-between p-6 transition hover:-translate-y-0.5 hover:shadow-lift"
        >
          <div>
            <p className="font-display text-lg font-bold text-ink-900">
              {data.pendingApplications} pending partner application(s)
            </p>
            <p className="mt-1 text-sm text-ink-500">Review and approve new Owner Partners.</p>
          </div>
          <span className="text-lake-700">Review &rarr;</span>
        </Link>
      )}
    </div>
  );
}

function DotIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M3 11.5 12 4l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
