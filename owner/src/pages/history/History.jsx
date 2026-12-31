import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useHistoryData from './useHistoryData';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import SearchField from '../../components/common/SearchField';
import Status from '../../components/common/Status';
import Icon from '../../components/common/Icon';
import { BookingSlotDot } from '../../components/common/SlotDot';
import { bookingStatusTone, bookingStatusLabel, guestsText, slotRange, slotSummary } from '../bookings/bookingDisplay';
import { ListSkeleton } from '../../components/common/Skeleton';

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

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.key, bookings.filter((b) => b.status === t.key).length])),
    [bookings]
  );

  return (
    <div className="page">
      <PageHeader title="Booking history" description="Completed and cancelled bookings" />

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="segmented self-start" role="tablist" aria-label="Booking status">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`segmented-item gap-2 ${tab === t.key ? 'segmented-item-active' : ''}`}
            >
              {t.label}
              {!loading && <span className="font-mono text-xs text-ink-500">{counts[t.key]}</span>}
            </button>
          ))}
        </div>
        <SearchField value={search} onChange={setSearch} placeholder="Search guest or booking ID" className="md:w-80" />
      </div>

      {loading && <div className="mt-6"><ListSkeleton rows={6} mobile /></div>}
      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyState title={`No ${tab} bookings`} subtitle={search.trim() ? 'Try a different search' : undefined} />
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <ul className="card mt-6 divide-y divide-line overflow-hidden">
          {filtered.map((b) => (
            <li key={b._id}>
              <Link
                to={`/bookings/${b._id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-sand-50 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,2fr)_auto_auto] md:px-5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-900">{b.guest?.fullName || b.guest?.phone}</p>
                  <p className="meta mt-0.5">{b.bookingId}</p>
                </div>
                <p className="hidden truncate text-sm text-ink-700 md:block">{b.homestay?.title || '—'}</p>
                <p className="col-span-2 flex items-center gap-2 text-sm text-ink-700 md:col-span-1">
                  <BookingSlotDot slots={b.slots} />
                  {slotRange(b.slots)}
                  <span className="text-ink-500">· {slotSummary(b.slots)}</span>
                </p>
                <p className="hidden text-right text-sm text-ink-700 md:block">{guestsText(b.guestCount)}</p>
                <div className="row-start-1 flex items-center gap-2 md:row-auto">
                  <Status tone={bookingStatusTone[b.status]}>{bookingStatusLabel[b.status]}</Status>
                  <Icon name="chevron_right" className="hidden text-ink-300 md:inline-block" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
