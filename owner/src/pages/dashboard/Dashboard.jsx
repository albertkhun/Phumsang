import { Link } from 'react-router-dom';
import useDashboardData from './useDashboardData';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';

const formatDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const statusStyles = {
  confirmed: 'bg-lake-50 text-lake-700',
  pending_payment: 'bg-accent-100 text-accent-600',
  completed: 'bg-sand-200 text-ink-700',
  cancelled: 'bg-red-50 text-red-600',
};

const statusLabel = {
  confirmed: 'Confirmed',
  pending_payment: 'Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export default function Dashboard() {
  const { user } = useAuth();
  const { data, inactiveHomestays, todaysBookings, loading, error } = useDashboardData();

  if (loading) return <Loader label="Loading dashboard..." />;
  if (error) return <p className="p-6 md:p-10 text-red-600">{error}</p>;

  const firstName = (user?.fullName || 'Host').split(' ')[0];

  const stats = [
    { label: "Today's Bookings", value: data.todaysEntries, icon: BookingsStatIcon },
    { label: 'Upcoming Guests', value: data.weeklyBookings, icon: GuestsStatIcon },
    { label: 'Active Homestays', value: data.activeHomestays, icon: HomeStatIcon },
  ];

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-ink-500 md:text-base">
          Welcome back, {firstName}! Here's what's happening across your homestays today.
        </p>
      </div>

      <h2 className="mt-6 font-display text-lg font-bold text-ink-900 md:mt-8">Overview</h2>
      <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6">
        {stats.map((s, i) => (
          <div key={s.label} className={`card p-5 md:p-6 ${i === 2 ? 'col-span-2 sm:col-span-1' : ''}`}>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lake-50 text-lake-700">
              <s.icon className="h-5 w-5" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-500">
              {s.label}
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-ink-900 md:text-3xl">{s.value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-6 font-display text-lg font-bold text-ink-900 md:mt-8">Quick Actions</h2>
      <div className="mt-3 flex gap-3">
        <Link to="/calendar" className="btn-primary flex flex-1 items-center justify-center gap-2 md:flex-initial">
          <CalendarIcon className="h-4 w-4" />
          <span className="sm:hidden">Manage</span>
          <span className="hidden sm:inline">Manage Calendar</span>
        </Link>
        <Link to="/bookings" className="btn-primary flex flex-1 items-center justify-center gap-2 md:flex-initial">
          <ListIcon className="h-4 w-4" />
          <span className="sm:hidden">View</span>
          <span className="hidden sm:inline">View Bookings</span>
        </Link>
      </div>

      {inactiveHomestays.length > 0 && (
        <div className="mt-6 card border border-accent-400/40 bg-accent-50 p-5 md:mt-8 md:p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink-900 md:text-lg">
            <AlertIcon className="h-5 w-5 text-accent-600" />
            Needs Attention
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {inactiveHomestays.map((h) => (
              <li key={h._id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-ink-700">
                  <span className="font-semibold">{h.title}</span> is inactive and hidden from guests.
                </span>
                <Link
                  to={`/homestays/${h._id}/edit`}
                  className="text-sm font-semibold text-lake-700 hover:underline"
                >
                  Review listing &rarr;
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 card p-5 md:mt-8 md:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-ink-900 md:text-lg">Today's Bookings</h2>
        </div>
        {todaysBookings.length === 0 ? (
          <p className="mt-4 text-sm text-ink-500">No guests checking in or staying today.</p>
        ) : (
          <BookingsTable bookings={todaysBookings} />
        )}
      </div>

      <div className="mt-6 card p-5 md:mt-8 md:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-ink-900 md:text-lg">Upcoming Bookings</h2>
          <Link to="/bookings" className="text-sm font-medium text-lake-700 hover:underline">
            View all
          </Link>
        </div>

        {data.upcomingBookings.length === 0 ? (
          <EmptyState
            title="No upcoming bookings yet"
            subtitle="Confirmed PhumdhiX bookings will show up here automatically."
          />
        ) : (
          <BookingsTable bookings={data.upcomingBookings} />
        )}
      </div>
    </div>
  );
}

function BookingsTable({ bookings }) {
  return (
    <>
      {/* Desktop/tablet: table */}
      <table className="mt-4 hidden w-full text-left text-sm sm:table">
        <thead>
          <tr className="border-b border-ink-500/10 text-xs uppercase tracking-wide text-ink-500">
            <th className="pb-3 font-semibold">Guest Name</th>
            <th className="pb-3 font-semibold">Homestay</th>
            <th className="pb-3 font-semibold">Stay Dates</th>
            <th className="pb-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => {
            const initials = (b.guest?.fullName || b.guest?.phone || '?').charAt(0).toUpperCase();
            return (
              <tr key={b._id} className="border-b border-ink-500/5 last:border-0">
                <td className="py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lake-100 text-xs font-semibold text-lake-700">
                      {initials}
                    </span>
                    <span className="font-medium text-ink-900">
                      {b.guest?.fullName || b.guest?.phone}
                    </span>
                  </div>
                </td>
                <td className="py-3 text-ink-700">{b.homestay?.title || '—'}</td>
                <td className="py-3 text-ink-700">
                  {b.slots.slice(0, 2).map((s) => `${formatDate(s.date)} (${s.period})`).join(', ')}
                </td>
                <td className="py-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[b.status] || 'bg-sand-200 text-ink-700'}`}>
                    {statusLabel[b.status] || b.status}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Mobile: stacked cards */}
      <div className="mt-4 flex flex-col gap-3 sm:hidden">
        {bookings.map((b) => {
          const initials = (b.guest?.fullName || b.guest?.phone || '?').charAt(0).toUpperCase();
          return (
            <div key={b._id} className="rounded-xl border border-ink-500/10 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lake-100 text-xs font-semibold text-lake-700">
                    {initials}
                  </span>
                  <span className="font-medium text-ink-900">{b.guest?.fullName || b.guest?.phone}</span>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[b.status] || 'bg-sand-200 text-ink-700'}`}>
                  {statusLabel[b.status] || b.status}
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-500">{b.homestay?.title || '—'}</p>
              <p className="mt-0.5 text-xs text-ink-500">
                {b.slots.slice(0, 2).map((s) => `${formatDate(s.date)} (${s.period})`).join(', ')}
              </p>
            </div>
          );
        })}
      </div>
    </>
  );
}

function GuestsStatIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="9" cy="8" r="3" />
      <path d="M2.5 19c1-3.5 3.7-5 6.5-5s5.5 1.5 6.5 5" strokeLinecap="round" />
      <circle cx="17" cy="8" r="2.4" />
      <path d="M15.5 14.2c2.2.3 3.9 1.7 4.7 4.3" strokeLinecap="round" />
    </svg>
  );
}
function BookingsStatIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8.5 14l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function HomeStatIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M3 11.5 12 4l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function CalendarIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  );
}
function ListIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" strokeLinecap="round" />
    </svg>
  );
}
function AlertIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M12 9v4M12 17h.01" strokeLinecap="round" />
      <path d="M10.3 3.9 2.6 17.5a1.5 1.5 0 0 0 1.3 2.3h16.2a1.5 1.5 0 0 0 1.3-2.3L13.7 3.9a1.5 1.5 0 0 0-2.6 0Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
