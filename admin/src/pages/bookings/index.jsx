import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listAllBookings } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, LoadMore, useDebounced } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import { inr, fmtDate, formatPhone, guestsText, titleCase } from '../../utils/format';
import Icon from '../../components/common/Icon';

const statusTone = { confirmed: 'green', completed: 'ink', cancelled: 'red', pending_payment: 'amber', expired: 'ink' };

const SourceTag = ({ b }) =>
  b.source === 'offline' ? <Badge tone="amber">Offline{b.channel ? ` · ${titleCase(b.channel)}` : ''}</Badge> : <Badge tone="blue">Online</Badge>;

const stayText = (b) => b.slots.map((s) => `${fmtDate(s.date, true)} ${s.period}`).join(', ');

export default function Bookings() {
  const [status, setStatus] = useState('all');
  const [source, setSource] = useState('all');
  const [params] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') || '');
  // The top-bar search lands here with ?q=
  useEffect(() => {
    const fromUrl = params.get('q');
    if (fromUrl !== null) setQ(fromUrl);
  }, [params]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const debouncedQ = useDebounced(q);
  const navigate = useNavigate();

  const filters = useMemo(() => ({ status, source, q: debouncedQ, from, to }), [status, source, debouncedQ, from, to]);
  const { rows, loading, loadingMore, error, hasMore, loadMore } = usePagedList(listAllBookings, filters);

  const open = (b) => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`);

  return (
    <Page title="Bookings" subtitle="Online bookings and offline bookings entered by owners.">
      <div className="flex flex-col gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Search booking ID, guest, phone or homestay" />
        <div className="flex flex-wrap items-center gap-3">
          <FilterPills
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
              { value: 'pending_payment', label: 'Pending payment' },
              { value: 'expired', label: 'Expired' },
            ]}
          />
          <FilterPills label="Source" value={source} onChange={setSource} options={['all', 'online', 'offline']} />
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-ink-500 sm:flex-none">
              <span className="shrink-0">Stay from</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input h-10 min-w-0 px-3" />
            </label>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-ink-500 sm:flex-none">
              <span className="shrink-0">to</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input h-10 min-w-0 px-3" />
            </label>
            {(from || to) && (
              <button className="btn-ghost h-10 w-10 shrink-0 px-0" aria-label="Clear dates" onClick={() => { setFrom(''); setTo(''); }}>
                <Icon name="close" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs text-ink-500">{loading ? 'Loading' : `${rows.length}${hasMore ? '+' : ''} booking${rows.length === 1 && !hasMore ? '' : 's'}`}</p>
      <div className="mt-2">
        <DataList
          rows={rows}
          loading={loading}
          error={error}
          emptyTitle="No bookings found"
          emptyIcon="receipt_long"
          onRowClick={open}
          columns={[
            { key: 'id', header: 'Booking', render: (b) => <><p className="font-mono font-medium text-ink-900">{b.bookingId}</p><SourceTag b={b} /></> },
            { key: 'guest', header: 'Guest', render: (b) => <><p className="text-ink-900">{b.guest?.fullName}</p><p className="text-xs text-ink-500">{[formatPhone(b.contactPhone), guestsText(b.guestCount)].filter(Boolean).join(' · ')}</p></> },
            { key: 'homestay', header: 'Homestay / owner', render: (b) => <><p className="text-ink-900">{b.homestay?.title}</p><p className="text-xs text-ink-500">{b.homestay?.owner?.fullName}</p></> },
            { key: 'stay', header: 'Stay', render: (b) => <span className="capitalize">{stayText(b)}</span> },
            {
              key: 'amount',
              header: 'Total · advance',
              render: (b) => (
                <>
                  <p className="text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</p>
                  <p className="text-xs text-ink-500">adv {inr(b.advanceAmount)}{b.discountAmount ? ` · −${inr(b.discountAmount)}` : ''}</p>
                </>
              ),
            },
            { key: 'status', header: 'Status', render: (b) => <Badge tone={statusTone[b.status]}>{titleCase(b.status)}</Badge> },
          ]}
          card={(b) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="meta text-ink-700">{b.bookingId}</p>
                <Badge tone={statusTone[b.status]}>{titleCase(b.status)}</Badge>
              </div>
              <p className="mt-1 font-medium text-ink-900">{b.homestay?.title}</p>
              <p className="text-xs text-ink-500">{[b.guest?.fullName, formatPhone(b.contactPhone), guestsText(b.guestCount)].filter(Boolean).join(' · ')}</p>
              <p className="mt-1 text-xs capitalize text-ink-700">{stayText(b)}</p>
              <div className="mt-2 flex items-center justify-between">
                <SourceTag b={b} />
                <span className="text-sm font-semibold text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</span>
              </div>
            </>
          )}
        />
        <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
      </div>
    </Page>
  );
}
