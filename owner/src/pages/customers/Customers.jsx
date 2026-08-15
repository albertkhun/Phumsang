import { useState } from 'react';
import useCustomersData from './useCustomersData';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Customers() {
  const { customers, loading, error } = useCustomersData();
  const [search, setSearch] = useState('');

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (c.fullName || '').toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q);
  });

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">Customer History</h1>
          <p className="mt-1 text-sm text-ink-500 md:text-base">Guests who have booked your homestay.</p>
        </div>
        <div className="relative sm:w-72">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest name or phone number"
            className="w-full rounded-full border border-ink-500/15 bg-white py-2.5 pl-10 pr-4 text-sm text-ink-900 placeholder:text-ink-500 focus:border-lake-400 focus:outline-none"
          />
        </div>
      </div>

      {loading && (
        <div className="mt-6">
          <Loader label="Loading customers..." />
        </div>
      )}
      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title={customers.length === 0 ? 'No customers yet' : 'No guests match your search'}
            subtitle={customers.length === 0 ? 'Guests will appear here after their first booking.' : undefined}
          />
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <div key={c.guestId} className="card p-5">
              <p className="font-display text-lg font-bold text-ink-900">{c.fullName || 'Guest'}</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-700">
                <PhoneIcon className="h-4 w-4 shrink-0 text-ink-500" />
                {c.phone}
              </p>

              <div className="mt-4 flex justify-between border-t border-ink-500/10 pt-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Total Bookings</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-ink-900">{c.totalBookings}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Last Booking</p>
                  <p className="mt-0.5 text-sm font-medium text-ink-900">{formatDate(c.lastBookingAt)}</p>
                </div>
              </div>
            </div>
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
function PhoneIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path
        d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
