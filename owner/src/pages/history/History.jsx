import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useHistoryData from './useHistoryData';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { formatDate, bookingStatusStyles, bookingStatusLabel } from '../bookings/bookingDisplay';

const TABS = [
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function History() {
  const { bookings, loading, error } = useHistoryData();
  const [tab, setTab] = useState('completed');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (b.status !== tab) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        b.bookingId.toLowerCase().includes(q) ||
        (b.guest?.fullName || '').toLowerCase().includes(q) ||
        (b.homestay?.title || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, tab, search]);

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">Booking History</h1>
      <p className="mt-1 text-sm text-ink-500 md:text-base">View your completed and cancelled bookings.</p>

      <div className="card mt-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-full bg-sand-100 p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === t.key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest or booking ID"
            className="w-full rounded-xl border-none bg-sand-100 py-3 pl-10 pr-4 text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-lake-400/40"
          />
        </div>
      </div>

      {loading && (
        <div className="mt-6">
          <Loader label="Loading history..." />
        </div>
      )}
      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title={`No ${tab} bookings`}
            subtitle="Completed and cancelled bookings will show up here."
          />
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((b) => (
            <Link key={b._id} to={`/bookings/${b._id}`} className="card flex flex-col p-5 transition hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-lake-700">#{b.bookingId}</p>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${bookingStatusStyles[b.status]}`}>
                  {bookingStatusLabel[b.status]}
                </span>
              </div>
              <p className="mt-2 font-display text-lg font-bold text-ink-900">
                {b.guest?.fullName || b.guest?.phone}
              </p>
              <p className="mt-1 text-sm text-ink-700">{b.homestay?.title || '—'}</p>
              <p className="mt-1 text-sm text-ink-500">
                {formatDate(b.slots[0]?.date)}
                {b.slots.length > 1 ? ` +${b.slots.length - 1} more` : ''}
              </p>
              <div className="mt-4 flex gap-5 border-t border-ink-500/10 pt-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Type</p>
                  <p className="mt-0.5 text-sm font-medium capitalize text-ink-900">
                    {b.slots[0]?.period ? `${b.slots[0].period} Stay` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Guests</p>
                  <p className="mt-0.5 text-sm font-medium text-ink-900">{b.guestCount} Guests</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function SearchIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" strokeLinecap="round" />
    </svg>
  );
}
