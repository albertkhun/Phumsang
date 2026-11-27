import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listAllBookings } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, useDebounced } from '../../components/ui';
import { inr, fmtDate, formatPhone, titleCase } from '../../utils/format';

const statusTone = { confirmed: 'green', completed: 'ink', cancelled: 'red', pending_payment: 'amber', expired: 'ink' };

const SourceTag = ({ b }) =>
  b.source === 'offline' ? <Badge tone="amber">Offline{b.channel ? ` · ${titleCase(b.channel)}` : ''}</Badge> : <Badge tone="lake">Online</Badge>;

const stayText = (b) => b.slots.map((s) => `${fmtDate(s.date, true)} ${s.period}`).join(', ');

export default function Bookings() {
  const [status, setStatus] = useState('all');
  const [source, setSource] = useState('all');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const debouncedQ = useDebounced(q);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(() => {
    setLoading(true);
    listAllBookings({ status, source, q: debouncedQ, from, to })
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [status, source, debouncedQ, from, to]);
  useEffect(load, [load]);

  const open = (b) => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`);

  return (
    <Page title="Booking Management" subtitle="Every online and owner-created offline booking.">
      <div className="flex flex-col gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Booking ID, guest, phone, homestay or owner" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterPills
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
          <div className="flex flex-wrap items-center gap-2">
            <FilterPills value={source} onChange={setSource} options={['all', 'online', 'offline']} />
            <label className="flex items-center gap-1 text-xs text-ink-500">
              Stay from
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-ink-500/15 px-2 py-1.5 text-sm" />
            </label>
            <label className="flex items-center gap-1 text-xs text-ink-500">
              to
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-ink-500/15 px-2 py-1.5 text-sm" />
            </label>
            {(from || to) && (
              <button className="text-xs font-medium text-lake-700" onClick={() => { setFrom(''); setTo(''); }}>
                Clear dates
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-ink-500">{loading ? 'Loading…' : `${rows.length} booking${rows.length === 1 ? '' : 's'}`}</p>
      <div className="mt-2">
        <DataList
          rows={rows}
          loading={loading}
          error={error}
          emptyTitle="No bookings found"
          onRowClick={open}
          columns={[
            { key: 'id', header: 'Booking', render: (b) => <><p className="font-semibold text-lake-700">{b.bookingId}</p><SourceTag b={b} /></> },
            { key: 'guest', header: 'Guest', render: (b) => <><p className="text-ink-900">{b.guest?.fullName}</p><p className="text-xs text-ink-500">{formatPhone(b.contactPhone)} · {b.guestCount} guests</p></> },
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
                <p className="text-xs font-semibold uppercase tracking-wide text-lake-600">{b.bookingId}</p>
                <Badge tone={statusTone[b.status]}>{titleCase(b.status)}</Badge>
              </div>
              <p className="mt-1 font-medium text-ink-900">{b.homestay?.title}</p>
              <p className="text-xs text-ink-500">{b.guest?.fullName} · {formatPhone(b.contactPhone)} · {b.guestCount} guests</p>
              <p className="mt-1 text-xs capitalize text-ink-700">{stayText(b)}</p>
              <div className="mt-2 flex items-center justify-between">
                <SourceTag b={b} />
                <span className="text-sm font-semibold text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</span>
              </div>
            </>
          )}
        />
      </div>
    </Page>
  );
}
