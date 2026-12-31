import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAdminDashboard } from '../../api/adminApi';
import { Page, StatCard, Badge, Notice } from '../../components/ui';
import Icon from '../../components/common/Icon';
import { inr, fmtDate, fmtShortDate, formatPhone } from '../../utils/format';
import { PageSkeleton } from '../../components/common/Skeleton';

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
    <Page title="Dashboard">
      {error && <Notice tone="red">{error}</Notice>}
      {!d && !error && <PageSkeleton />}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            <StatCard icon="today" label="Today's bookings" value={d.todaysBookings} to="/bookings" />
            <StatCard icon="event_upcoming" label="Upcoming" value={d.upcomingBookings} tone="ink" to="/bookings" />
            <StatCard icon="calendar_month" label="This month" value={d.monthlyBookings} hint="Stays this month" tone="ink" />
            <StatCard icon="receipt_long" label="All bookings" value={d.totalBookings} tone="ink" to="/bookings" />
            <StatCard icon="payments" label="Advance collected" value={inr(d.advanceCollected)} tone="green" hint="Online, via PayU" to="/payments" />
            <StatCard
              icon="how_to_reg"
              label="Pending applications"
              value={d.pendingApplications}
              tone={d.pendingApplications ? 'amber' : 'ink'}
              hint={d.pendingApplications ? 'Waiting for review' : 'None waiting'}
              to="/applications"
            />
            <StatCard icon="cottage" label="Live homestays" value={d.activeHomestays} hint={`${d.inactiveHomestays} inactive`} tone="ink" to="/homestays" />
            <StatCard icon="group" label="Owners · customers" value={`${d.totalOwners} · ${d.totalCustomers}`} tone="ink" to="/owners" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="card overflow-hidden">
              <div className="flex h-14 items-center justify-between border-b border-line px-5">
                <h2 className="text-base font-semibold text-ink-900">Recent bookings</h2>
                <Link to="/bookings" className="inline-flex items-center gap-0.5 text-sm font-medium text-lake-800 hover:underline">
                  View all <Icon name="chevron_right" />
                </Link>
              </div>
              <div className="divide-y divide-line">
                {d.recentBookings.length === 0 && <p className="px-5 py-8 text-center text-sm text-ink-500">No bookings yet</p>}
                {d.recentBookings.map((b) => (
                  <button
                    key={b._id}
                    onClick={() => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`)}
                    className="flex w-full items-start justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-sand-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {b.guest?.fullName} {b.contactPhone && <span className="font-normal text-ink-500">· {formatPhone(b.contactPhone)}</span>}
                      </p>
                      <p className="truncate text-xs text-ink-500">
                        {b.homestay?.title} · <span className="capitalize">{b.slots.map((s) => `${fmtDate(s.date, true)} ${s.period}`).join(', ')}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</p>
                      <Badge tone={b.source === 'offline' ? 'amber' : 'blue'}>{b.source === 'offline' ? 'Offline' : 'Online'}</Badge>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="card overflow-hidden">
              <div className="flex h-14 items-center justify-between border-b border-line px-5">
                <h2 className="text-base font-semibold text-ink-900">Recent partner applications</h2>
                <Link to="/applications" className="inline-flex items-center gap-0.5 text-sm font-medium text-lake-800 hover:underline">
                  View all <Icon name="chevron_right" />
                </Link>
              </div>
              <div className="divide-y divide-line">
                {d.recentApplications.length === 0 && <p className="px-5 py-8 text-center text-sm text-ink-500">No applications yet</p>}
                {d.recentApplications.map((a) => (
                  <button
                    key={a._id}
                    onClick={() => navigate(`/applications?open=${a._id}`)}
                    className="flex w-full items-start justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-sand-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">{a.homestayName}</p>
                      <p className="truncate text-xs text-ink-500">
                        {a.fullName} · {a.location || '—'} · {fmtShortDate(a.createdAt)}
                      </p>
                    </div>
                    <Badge tone={statusTone[a.status]}><span className="capitalize">{a.status}</span></Badge>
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
