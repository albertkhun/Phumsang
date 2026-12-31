import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useBookingsData from './useBookingsData';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import SearchField from '../../components/common/SearchField';
import Status from '../../components/common/Status';
import Icon from '../../components/common/Icon';
import { BookingSlotDot } from '../../components/common/SlotDot';
import {
  inr,
  guestsText,
  slotRange,
  slotSummary,
  bookingStatusTone,
  bookingStatusLabel,
  paymentStatusTone,
} from './bookingDisplay';
import { todayLocal as todayStr } from '../../utils/format';
import { ListSkeleton } from '../../components/common/Skeleton';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
];

const advanceLabel = (status) => (status === 'paid' ? 'Paid' : status === 'offline' ? 'Offline' : 'Unpaid');

export default function Bookings() {
  const { bookings, loading, error } = useBookingsData();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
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
    <div className="page">
      <PageHeader
        title="Bookings"
        description="Active bookings across your homestays. Completed and cancelled ones are in booking history."
        actions={
          <Link to="/bookings/new" className="btn-primary">
            <Icon name="add" />
            Add manual booking
          </Link>
        }
      />

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search guest or booking ID"
          className="md:w-80"
        />
        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="segmented" role="tablist" aria-label="Filter bookings">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={`segmented-item ${filter === f.key ? 'segmented-item-active' : ''}`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {homestayOptions.length > 1 && (
            <select
              value={homestayFilter}
              onChange={(e) => setHomestayFilter(e.target.value)}
              aria-label="Homestay"
              className="input w-auto shrink-0 pr-8"
            >
              <option value="all">All homestays</option>
              {homestayOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading && <div className="mt-6"><ListSkeleton rows={6} mobile /></div>}
      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title={bookings.length === 0 ? 'No active bookings' : 'No bookings match your filters'}
            subtitle={bookings.length === 0 ? 'Confirmed Phumsang bookings appear here as guests book' : undefined}
          />
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((b) => (
            <Link
              key={b._id}
              to={`/bookings/${b._id}`}
              className="card flex flex-col p-5 transition-colors hover:border-ink-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="meta">{b.bookingId}</p>
                  <h3 className="mt-1 truncate text-base font-medium text-ink-900">{b.guest?.fullName || b.guest?.phone}</h3>
                </div>
                <Status tone={bookingStatusTone[b.status]}>{bookingStatusLabel[b.status]}</Status>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
                <div className="min-w-0">
                  <dt className="text-xs text-ink-500">Homestay</dt>
                  <dd className="mt-1 truncate text-ink-900">{b.homestay?.title || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Stay</dt>
                  <dd className="mt-1 flex items-center gap-2 text-ink-900">
                    <BookingSlotDot slots={b.slots} />
                    {slotRange(b.slots)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-end justify-between gap-3">
                <p className="text-xs text-ink-500">
                  {[slotSummary(b.slots), guestsText(b.guestCount)].filter(Boolean).join(' · ')}
                </p>
                <div className="text-right">
                  <Status tone={paymentStatusTone[b.payment?.status] || 'amber'}>
                    Advance {advanceLabel(b.payment?.status).toLowerCase()}
                  </Status>
                  <p className="mt-1 text-base font-medium text-ink-900">{inr(b.advanceAmount)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
