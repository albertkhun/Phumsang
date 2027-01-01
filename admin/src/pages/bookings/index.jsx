import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listAllBookings } from '../../api/adminApi';
import { Page, SearchInput, Tabs, Toolbar, SelectFilter, DateRange, DataList, LoadMore, useDebounced } from '../../components/ui';
import { bookingColumns as col, BookingRow } from '../../components/booking/bookingColumns';
import usePagedList from '../../hooks/usePagedList';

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

  const filtered = q || from || to || source !== 'all';
  const clear = () => {
    setQ('');
    setFrom('');
    setTo('');
    setSource('all');
  };

  return (
    <Page title="Bookings">
      <Tabs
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
      <Toolbar
        search={<SearchInput value={q} onChange={setQ} placeholder="Booking ID, guest, phone or homestay" />}
        active={[source !== 'all', from || to].filter(Boolean).length}
        note={!loading && rows.length > 0 && `${rows.length}${hasMore ? '+' : ''} booking${rows.length === 1 && !hasMore ? '' : 's'}`}
      >
        <SelectFilter
          label="Source"
          value={source}
          onChange={setSource}
          options={[{ value: 'all', label: 'Any' }, { value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline (entered by owner)' }]}
        />
        <DateRange label="Stay" from={from} to={to} onFrom={setFrom} onTo={setTo} />
        {filtered && <button type="button" className="btn-quiet" onClick={clear}>Clear filters</button>}
      </Toolbar>

      <DataList
        rows={rows}
        loading={loading}
        error={error}
        emptyTitle="No bookings found"
        emptySubtitle={filtered || status !== 'all' ? 'Try another status or clear the filters.' : undefined}
        onRowClick={(b) => navigate(`/bookings/${encodeURIComponent(b.bookingId)}`)}
        columns={[col.id, col.guest, col.homestay, col.stay, col.total, col.advance, col.status]}
        card={(b) => <BookingRow b={b} />}
      />
      <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
    </Page>
  );
}
