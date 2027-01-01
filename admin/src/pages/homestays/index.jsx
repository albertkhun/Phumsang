import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listAllHomestays, setHomestayStatus } from '../../api/adminApi';
import { Page, SearchInput, Tabs, Toolbar, DataList, Status, LoadMore, toast, useDebounced } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import { inr, formatPhone } from '../../utils/format';
import { LISTING_STATUS, statusOf } from '../../utils/status';
import { cldUrl } from '../../utils/image';

const Cover = ({ h, width, className }) =>
  h.coverImage?.url ? (
    <img src={cldUrl(h.coverImage.url, width)} loading="lazy" decoding="async" alt="" className={`shrink-0 rounded object-cover ${className}`} />
  ) : (
    <span className={`shrink-0 rounded bg-wash-200 ${className}`} />
  );

const ListingStatus = ({ status }) => {
  const s = statusOf(LISTING_STATUS, status);
  return <Status tone={s.tone}>{s.label}</Status>;
};

export default function Homestays() {
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const params = useMemo(() => ({ status, q: debouncedQ }), [status, debouncedQ]);
  const { rows, setRows, loading, loadingMore, error, hasMore, loadMore } = usePagedList(listAllHomestays, params);
  const [togglingId, setTogglingId] = useState(null);
  const navigate = useNavigate();

  const setTo = async (h, next, undo) => {
    setTogglingId(h._id);
    try {
      await setHomestayStatus(h._id, next);
      setRows((prev) => prev.map((r) => (r._id === h._id ? { ...r, status: next } : r)));
      toast(next === 'active' ? `${h.title} is shown to guests` : `${h.title} is hidden from guests`, { undo });
    } catch (err) {
      toast(err.message, { error: true });
    } finally {
      setTogglingId(null);
    }
  };
  const toggle = (e, h) => {
    e.stopPropagation();
    setTo(h, h.status === 'active' ? 'inactive' : 'active', () => setTo(h, h.status));
  };

  const toggleButton = (h) => (
    <button
      type="button"
      onClick={(e) => toggle(e, h)}
      disabled={togglingId === h._id}
      aria-label={`${h.status === 'active' ? 'Deactivate' : 'Activate'} ${h.title}`}
      className={h.status === 'active' ? 'btn-row-danger' : 'btn-row'}
    >
      {h.status === 'active' ? 'Deactivate' : 'Activate'}
    </button>
  );

  return (
    <Page title="Homestays" subtitle="Inactive homestays are hidden from guests.">
      <Tabs label="Status" value={status} onChange={setStatus} options={['all', 'active', 'inactive']} />
      <Toolbar search={<SearchInput value={q} onChange={setQ} placeholder="Homestay, address or owner" />} />
      <DataList
        rows={rows}
        loading={loading}
        error={error}
        emptyTitle="No homestays found"
        onRowClick={(h) => navigate(`/homestays/${h._id}`)}
        columns={[
          {
            key: 'title',
            header: 'Homestay',
            render: (h) => (
              <div className="flex items-center gap-3">
                <Cover h={h} width={120} className="h-9 w-12" />
                <div>
                  <p className="font-medium text-ink-900">{h.title}</p>
                  <p className="sub">{h.address}</p>
                </div>
              </div>
            ),
          },
          { key: 'owner', header: 'Owner', render: (h) => <><p>{h.owner?.fullName || 'None'}</p><p className="sub whitespace-nowrap">{formatPhone(h.owner?.phone)}</p></> },
          { key: 'day', header: 'Day, per person', num: true, render: (h) => inr(h.dayPrice) },
          { key: 'night', header: 'Night, per person', num: true, render: (h) => inr(h.nightPrice) },
          { key: 'status', header: 'Status', className: 'pl-8', render: (h) => <ListingStatus status={h.status} /> },
          { key: 'actions', header: <span className="sr-only">Actions</span>, render: toggleButton, className: 'text-right' },
        ]}
        card={(h) => (
          <div className="flex gap-3">
            <Cover h={h} width={160} className="h-14 w-[4.5rem]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate font-medium text-ink-900">{h.title}</p>
                <ListingStatus status={h.status} />
              </div>
              <p className="truncate text-ink-700">{h.owner?.fullName}</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="sub">Day {inr(h.dayPrice)}, night {inr(h.nightPrice)}</p>
                {toggleButton(h)}
              </div>
            </div>
          </div>
        )}
      />
      <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
    </Page>
  );
}
