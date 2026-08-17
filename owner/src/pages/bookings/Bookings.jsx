import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useBookingsData from './useBookingsData';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { formatDate, bookingStatusStyles, bookingStatusLabel, paymentStatusStyles } from './bookingDisplay';

const todayStr = () => new Date().toISOString().slice(0, 10);

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
];

export default function Bookings() {
  const { bookings, loading, error } = useBookingsData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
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

    const today = todayStr();
    const isToday = b.slots.some((s) => s.date === today);
    if (filter === 'today' && !isToday) return false;
    if (filter === 'upcoming' && isToday) return false;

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
      <p className="mt-1 text-sm text-ink-500 md:text-base">View and manage your PhumdhiX reservations.</p>

      <div className="relative mt-5">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search guest or booking ID"
          className="w-full rounded-xl border-none bg-sand-100 py-3 pl-11 pr-4 text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-lake-400/40"
        />
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="flex flex-1 gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                filter === f.key
                  ? 'bg-lake-800 text-white'
                  : 'border border-ink-500/15 text-ink-900 hover:bg-sand-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {homestayOptions.length > 1 && (
          <select
            value={homestayFilter}
            onChange={(e) => setHomestayFilter(e.target.value)}
            className="shrink-0 rounded-full border border-ink-500/15 bg-white px-3 py-2 text-sm font-medium text-ink-900"
          >
            <option value="all">All Homestays</option>
            {homestayOptions.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title}
              </option>
            ))}
          </select>
        )}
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
            title={bookings.length === 0 ? 'No active bookings' : 'No bookings match your filters'}
            subtitle={bookings.length === 0 ? 'Confirmed PhumdhiX bookings will appear here automatically.' : undefined}
          />
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((b) => {
            const nights = b.slots.filter((s) => s.period === 'night').length;
            const days = b.slots.filter((s) => s.period === 'day').length;
            const dates = b.slots.map((s) => s.date).sort();

            return (
              <Link key={b._id} to={`/bookings/${b._id}`} className="card flex flex-col gap-3 p-4 transition hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold uppercase tracking-wide text-ink-500">#{b.bookingId}</span>
                    <h3 className="mt-1 font-display text-lg font-bold text-ink-900">
                      {b.guest?.fullName || b.guest?.phone}
                    </h3>
                    <span className="mt-0.5 flex items-center gap-1 text-sm text-ink-700">
                      <span className="material-symbols-outlined text-[16px]">group</span>
                      {b.guestCount} Guests
                    </span>
                  </div>
                  <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-bold ${bookingStatusStyles[b.status]}`}>
                    {bookingStatusLabel[b.status]}
                  </span>
                </div>

                <div className="h-px w-full bg-ink-500/10" />

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold uppercase tracking-wide text-ink-500">Property</span>
                    <span className="text-sm font-semibold text-ink-900">{b.homestay?.title || '—'}</span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="text-xs font-bold uppercase tracking-wide text-ink-500">Dates</span>
                    <span className="text-sm font-semibold text-ink-900">
                      {formatDate(dates[0])}
                      {dates.length > 1 ? ` \u2013 ${formatDate(dates[dates.length - 1])}` : ''}
                    </span>
                  </div>
                </div>

                <div className="mt-1 flex items-end justify-between">
                  <span className="text-sm text-ink-500">
                    {nights > 0 ? `${nights} Night${nights > 1 ? 's' : ''}` : `${days} Day${days > 1 ? 's' : ''}`}
                  </span>
                  <div className="text-right">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-ink-500">
                      Advance{' '}
                      <span
                        className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold capitalize ${
                          paymentStatusStyles[b.payment?.status] || 'bg-sand-200 text-ink-700'
                        }`}
                      >
                        {b.payment?.status === 'paid' ? 'Paid' : 'Unpaid'}
                      </span>
                    </span>
                    <span className="font-display text-lg font-bold text-lake-800">₹{b.advanceAmount}</span>
                  </div>
                </div>
              </Link>
            );
          })}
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
