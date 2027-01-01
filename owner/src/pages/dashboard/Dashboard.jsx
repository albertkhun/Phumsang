import { Link } from 'react-router-dom';
import useDashboardData from './useDashboardData';
import OccupancyStrip from './OccupancyStrip';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import Status from '../../components/common/Status';
import PlanBanner from '../../components/common/PlanBanner';
import { BookingSlotDot } from '../../components/common/SlotDot';
import { bookingStatusTone, bookingStatusLabel, guestsText, slotRange, slotSummary } from '../bookings/bookingDisplay';
import { PageSkeleton } from '../../components/common/Skeleton';

const shortDate = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const weekRange = () => {
  const start = new Date();
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return `${shortDate(start)} – ${shortDate(end)}`;
};

const guestName = (b) => b.guest?.fullName || b.guest?.phone || 'Guest';

export default function Dashboard() {
  const { data, homestays, inactiveHomestays, todaysBookings, loading, error } = useDashboardData();

  if (loading) return <div className="page"><PageSkeleton /></div>;
  if (error) return <p className="page text-sm text-red-600">{error}</p>;

  const now = new Date();
  const today = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const stats = [
    { label: 'Staying today', value: data.todaysEntries, caption: shortDate(now) },
    { label: 'Stays this week', value: data.weeklyBookings, caption: weekRange() },
    { label: 'Stays this month', value: data.monthlyBookings, caption: now.toLocaleDateString('en-IN', { month: 'long' }) },
    {
      label: 'Homestays',
      value: data.activeHomestays,
      caption: inactiveHomestays.length ? `${inactiveHomestays.length} inactive` : 'All visible to guests',
    },
  ];

  return (
    <div className="page">
      <PageHeader
        title={today}
        actions={
          <>
            <Link to="/check-in" className="btn-secondary">
              <Icon name="qr_code_scanner" />
              Check in guest
            </Link>
            <Link to="/bookings/new" className="btn-primary">
              <Icon name="add" />
              Add booking
            </Link>
          </>
        }
      />
      <PlanBanner className="mt-6" />

      {inactiveHomestays.length > 0 && (
        <div className="mt-6 flex flex-col gap-2 rounded-xl border border-accent-400/40 bg-accent-50 px-4 py-3">
          {inactiveHomestays.map((h) => (
            <div key={h._id} className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-ink-900">
                <Icon name="visibility_off" className="text-accent-600" />
                <span>
                  {h.title} is inactive and hidden from guests
                </span>
              </p>
              <Link to={`/homestays/${h._id}/edit`} className="link tap pl-7 sm:pl-0">
                Review listing
              </Link>
            </div>
          ))}
        </div>
      )}

      <section
        aria-label="Overview"
        className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-soft lg:grid-cols-4"
      >
        {stats.map((s) => (
          <div key={s.label} className="bg-white p-4 md:p-5">
            <p className="text-sm text-ink-500">{s.label}</p>
            <p className="mt-2 text-[28px] font-medium leading-none text-ink-900 md:text-[32px]">{s.value}</p>
            <p className="meta mt-2">{s.caption}</p>
          </div>
        ))}
      </section>

      <div className="mt-6">
        <OccupancyStrip homestays={homestays} occupancy={data.occupancy} />
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section className="card p-5 md:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-medium text-ink-900">Staying today</h2>
            <span className="meta">{todaysBookings.length}</span>
          </div>
          {todaysBookings.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">No guests checking in or staying today</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {todaysBookings.map((b) => (
                <li key={b._id}>
                  <Link to={`/bookings/${b._id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-sand-50">
                    <BookingSlotDot slots={b.slots} size={14} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">{guestName(b)}</p>
                      <p className="truncate text-xs text-ink-500">
                        {[b.homestay?.title || '—', guestsText(b.guestCount)].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <Icon name="chevron_right" className="text-ink-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5 md:px-6 md:pt-6">
            <h2 className="text-base font-medium text-ink-900">Upcoming bookings</h2>
            <Link to="/bookings" className="link tap text-sm">
              View all
            </Link>
          </div>

          {data.upcomingBookings.length === 0 ? (
            <div className="p-5 md:p-6">
              <EmptyState title="No upcoming bookings" subtitle="Confirmed Phumsang bookings appear here as guests book" />
            </div>
          ) : (
            <UpcomingTable bookings={data.upcomingBookings} />
          )}
        </section>
      </div>
    </div>
  );
}

function UpcomingTable({ bookings }) {
  return (
    <>
      <table className="mt-4 hidden w-full text-sm sm:table">
        <thead className="border-y border-line bg-sand-50">
          <tr>
            <th className="th pl-6">Guest</th>
            <th className="th">Homestay</th>
            <th className="th">Stay</th>
            <th className="th pr-6">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {bookings.map((b) => (
            <tr key={b._id} className="transition-colors hover:bg-sand-50">
              <td className="py-3 pl-6 pr-4">
                <Link to={`/bookings/${b._id}`} className="font-medium text-ink-900 hover:underline">
                  {guestName(b)}
                </Link>
              </td>
              <td className="px-4 py-3 text-ink-700">{b.homestay?.title || '—'}</td>
              <td className="px-4 py-3">
                <span className="flex items-center gap-2 text-ink-900">
                  <BookingSlotDot slots={b.slots} />
                  {slotRange(b.slots)}
                </span>
                <span className="meta mt-0.5 block pl-5">{slotSummary(b.slots)}</span>
              </td>
              <td className="py-3 pl-4 pr-6">
                <Status tone={bookingStatusTone[b.status]}>{bookingStatusLabel[b.status] || b.status}</Status>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="mt-2 divide-y divide-line px-5 pb-2 sm:hidden">
        {bookings.map((b) => (
          <li key={b._id}>
            <Link to={`/bookings/${b._id}`} className="flex items-center gap-3 py-3">
              <BookingSlotDot slots={b.slots} size={14} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-900">{guestName(b)}</p>
                <p className="truncate text-xs text-ink-500">
                  {slotRange(b.slots)} · {b.homestay?.title || '—'}
                </p>
              </div>
              <Status tone={bookingStatusTone[b.status]}>{bookingStatusLabel[b.status] || b.status}</Status>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
