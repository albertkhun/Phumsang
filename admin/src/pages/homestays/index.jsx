import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listAllHomestays, setHomestayStatus } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, LoadMore, useDebounced } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import { inr } from '../../utils/format';
import { cldUrl } from '../../utils/image';

export default function Homestays() {
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const params = useMemo(() => ({ status, q: debouncedQ }), [status, debouncedQ]);
  const { rows, setRows, loading, loadingMore, error: loadError, hasMore, loadMore } = usePagedList(listAllHomestays, params);
  const [toggleError, setToggleError] = useState('');
  const error = loadError || toggleError;
  const [togglingId, setTogglingId] = useState(null);
  const navigate = useNavigate();

  const toggle = async (e, h) => {
    e.stopPropagation();
    setTogglingId(h._id);
    setToggleError('');
    const next = h.status === 'active' ? 'inactive' : 'active';
    try {
      await setHomestayStatus(h._id, next);
      setRows((prev) => prev.map((r) => (r._id === h._id ? { ...r, status: next } : r)));
    } catch (err) {
      setToggleError(err.message);
    } finally {
      setTogglingId(null);
    }
  };

  const toggleButton = (h) => (
    <button
      onClick={(e) => toggle(e, h)}
      disabled={togglingId === h._id}
      className={h.status === 'active' ? 'btn-sm-danger' : 'btn-sm-success'}
    >
      {h.status === 'active' ? 'Deactivate' : 'Activate'}
    </button>
  );

  return (
    <Page title="Homestays" subtitle="Every listing on Phumsang. Inactive listings are hidden from guests.">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <FilterPills value={status} onChange={setStatus} options={['all', 'active', 'inactive']} />
        <SearchInput value={q} onChange={setQ} placeholder="Homestay, address or owner" className="md:w-80" />
      </div>
      <div className="mt-4">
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
                  {h.coverImage?.url && <img src={cldUrl(h.coverImage.url, 120)} loading="lazy" decoding="async" alt="" className="h-10 w-14 rounded-md object-cover" />}
                  <div>
                    <p className="font-medium text-ink-900">{h.title}</p>
                    <p className="text-xs text-ink-500">{h.address}</p>
                  </div>
                </div>
              ),
            },
            { key: 'owner', header: 'Owner', render: (h) => <><p>{h.owner?.fullName || '—'}</p><p className="text-xs text-ink-500">{h.owner?.phone}</p></> },
            { key: 'price', header: 'Day / Night (per person)', render: (h) => `${inr(h.dayPrice)} / ${inr(h.nightPrice)}` },
            { key: 'status', header: 'Status', render: (h) => <Badge tone={h.status === 'active' ? 'green' : 'ink'}>{h.status}</Badge> },
            { key: 'actions', header: '', render: toggleButton, className: 'text-right' },
          ]}
          card={(h) => (
            <div className="flex gap-3">
              {h.coverImage?.url && <img src={cldUrl(h.coverImage.url, 160)} loading="lazy" decoding="async" alt="" className="h-16 w-20 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-ink-900">{h.title}</p>
                  <Badge tone={h.status === 'active' ? 'green' : 'ink'}>{h.status}</Badge>
                </div>
                <p className="text-xs text-ink-500">{h.owner?.fullName} · {inr(h.dayPrice)} / {inr(h.nightPrice)}</p>
                <div className="mt-2">{toggleButton(h)}</div>
              </div>
            </div>
          )}
        />
        <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
      </div>
    </Page>
  );
}
