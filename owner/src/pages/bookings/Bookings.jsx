import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useBookingsData from './useBookingsData';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { formatDate, bookingStatusStyles, bookingStatusLabel, paymentStatusStyles } from './bookingDisplay';

export default function Bookings() {
  const { bookings, loading, error } = useBookingsData();
  const [search, setSearch] = useState('');
  const [homestayFilter, setHomestayFilter] = useState('all');

  const homestayOptions = useMemo(() => {
    const map = new Map();
    bookings.forEach((b) => {
      if (b.homestay?._id) map.set(b.homestay._id, b.homestay.title);
    });
    return Array.from(map, ([id, title]) => ({ id, title }));
  }, [bookings]);

  const filtered = bookings.filter((b) => {
    if (homestayFilter !== 'all' && b.homestay?._id !== homestayFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      b.bookingId.toLowerCase().includes(q) ||
      (b.guest?.fullName || '').toLowerCase().includes(q) ||
      (b.guest?.phone || '').toLowerCase().includes(q) ||
      (b.homestay?.title || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">Bookings</h1>
      <p className="mt-1 text-sm text-ink-500 md:text-base">View your upcoming PhumdhiX reservations.</p>

      <div className="card mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        {homestayOptions.length > 1 && (
          <select
            value={homestayFilter}
            onChange={(e) => setHomestayFilter(e.target.value)}
            className="rounded-full border border-ink-500/15 bg-white px-4 py-2.5 text-sm font-medium text-ink-900 sm:w-56"
          >
            <option value="all">All Homestays</option>
            {homestayOptions.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title}
              </option>
            ))}
          </select>
        )}

        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest or booking ID"
            className="w-full rounded-full border border-ink-500/15 bg-white py-2.5 pl-10 pr-4 text-sm text-ink-900 placeholder:text-ink-500 focus:border-lake-400 focus:outline-none"
          />
        </div>
      </div>

      {loading && (
        <div className="mt-6">
          <Loader label="Loading bookings..." />
        </div>
      )}
      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title={bookings.length === 0 ? 'No active bookings' : 'No bookings match your search'}
            subtitle={bookings.length === 0 ? 'Confirmed PhumdhiX bookings will appear here automatically.' : undefined}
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

              <div className="mt-3 flex items-center gap-1.5 text-sm text-ink-700">
                <HomeIcon className="h-4 w-4 shrink-0 text-ink-500" />
                <span className="truncate">{b.homestay?.title || '—'}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-700">
                <CalendarIcon className="h-4 w-4 shrink-0 text-ink-500" />
                {formatDate(b.slots[0]?.date)}
                {b.slots.length > 1 ? ` +${b.slots.length - 1} more` : ''}
              </div>

              <div className="mt-4 flex items-end justify-between gap-2 border-t border-ink-500/10 pt-3">
                <div className="flex gap-5">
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
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                      paymentStatusStyles[b.payment?.status] || 'bg-sand-200 text-ink-700'
                    }`}
                  >
                    {b.payment?.status === 'paid' ? 'Paid' : 'Unpaid'}
                  </span>
                  <ChevronIcon className="h-4 w-4 text-ink-500" />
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
function HomeIcon(props) {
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
function ChevronIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
