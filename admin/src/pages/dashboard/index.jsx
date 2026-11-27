import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAdminDashboard } from '../../api/adminApi';
import Loader from '../../components/common/Loader';
import { Page, StatCard, Badge } from '../../components/ui';
import { inr, fmtShortDate, formatPhone } from '../../utils/format';

const statusTone = { pending: 'amber', approved: 'green', rejected: 'red' };

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    getAdminDashboard()
      .then((res) => setD(res.data))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <Page title="Dashboard" subtitle="Platform performance at a glance.">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!d && !error && <Loader label="Loading dashboard..." />}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            <StatCard label="Today's bookings" value={d.todaysBookings} />
            <StatCard label="Upcoming bookings" value={d.upcomingBookings} />
            <StatCard label="This month" value={d.monthlyBookings} hint="bookings with stays this month" />
            <StatCard label="Total bookings" value={d.totalBookings} tone="ink" />
            <StatCard label="Advance collected" value={inr(d.advanceCollected)} tone="green" hint="online, via PayU" />
            <StatCard
              label="Pending applications"
              value={d.pendingApplications}
              tone={d.pendingApplications ? 'amber' : 'ink'}
              hint={d.pendingApplications ? 'waiting for review' : 'all caught up'}
            />
            <StatCard label="Homestays" value={d.activeHomestays} hint={`${d.inactiveHomestays} inactive`} tone="ink" />
            <StatCard label="Owners · Customers" value={`${d.totalOwners} · ${d.totalCustomers}`} tone="ink" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-ink-900">Recent bookings</h2>
                <Link to="/bookings" className="text-sm font-medium text-lake-700">View all</Link>
              </div>
              <div className="mt-3 divide-y divide-ink-500/10">
                {d.recentBookings.length === 0 && <p className="py-6 text-center text-sm text-ink-500">No bookings yet.</p>}
                {d.recentBookings.map((b) => (
                  <button
                    key={b._id}
                    onClick={() => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`)}
                    className="flex w-full items-start justify-between gap-3 py-3 text-left hover:bg-lake-50/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {b.guest?.fullName} <span className="font-normal text-ink-500">· {formatPhone(b.contactPhone)}</span>
                      </p>
                      <p className="truncate text-xs text-ink-500">
                        {b.homestay?.title} · {b.slots.map((s) => `${s.date} ${s.period}`).join(', ')}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</p>
                      <Badge tone={b.source === 'offline' ? 'amber' : 'lake'}>{b.source === 'offline' ? 'Offline' : 'Online'}</Badge>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-ink-900">Recent partner applications</h2>
                <Link to="/applications" className="text-sm font-medium text-lake-700">View all</Link>
              </div>
              <div className="mt-3 divide-y divide-ink-500/10">
                {d.recentApplications.length === 0 && <p className="py-6 text-center text-sm text-ink-500">No applications yet.</p>}
                {d.recentApplications.map((a) => (
                  <button
                    key={a._id}
                    onClick={() => navigate(`/applications?open=${a._id}`)}
                    className="flex w-full items-start justify-between gap-3 py-3 text-left hover:bg-lake-50/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">{a.homestayName}</p>
                      <p className="truncate text-xs text-ink-500">
                        {a.fullName} · {a.location || '—'} · {fmtShortDate(a.createdAt)}
                      </p>
                    </div>
                    <Badge tone={statusTone[a.status]}>{a.status}</Badge>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </Page>
  );
}
