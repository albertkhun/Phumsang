import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setUserStatus } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, LoadMore, useDebounced } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import { fmtShortDate, formatPhone } from '../../utils/format';

// Shared list for the Customers and Owners pages.
// rowActions(user, onError): extra buttons beside Activate/Deactivate.
export default function PeopleList({ title, subtitle, fetcher, basePath, extraFilters, extraColumns = [], cardExtra, rowActions }) {
  const [status, setStatus] = useState('all');
  const [extra, setExtra] = useState('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [togglingId, setTogglingId] = useState(null);
  const [toggleError, setToggleError] = useState('');
  const navigate = useNavigate();

  const params = useMemo(
    () => ({ status, q: debouncedQ, ...(extraFilters ? { [extraFilters.param]: extra } : {}) }),
    [status, debouncedQ, extra, extraFilters]
  );
  const { rows, setRows, loading, loadingMore, error: loadError, hasMore, loadMore } = usePagedList(fetcher, params);
  const error = loadError || toggleError;

  const toggle = async (e, u) => {
    e.stopPropagation();
    setTogglingId(u._id);
    setToggleError('');
    // Show the new status straight away; undo it if the server refuses.
    const flip = (isActive) => setRows((prev) => prev.map((r) => (r._id === u._id ? { ...r, isActive } : r)));
    flip(!u.isActive);
    try {
      await setUserStatus(u._id, !u.isActive);
    } catch (err) {
      flip(u.isActive);
      setToggleError(err.message);
    } finally {
      setTogglingId(null);
    }
  };
  const toggleButton = (u) => (
    <button
      onClick={(e) => toggle(e, u)}
      disabled={togglingId === u._id}
      className={u.isActive ? 'btn-sm-danger' : 'btn-sm-success'}
    >
      {u.isActive ? 'Deactivate' : 'Activate'}
    </button>
  );
  // Clicks and key presses here must not also open the row.
  const actions = (u, className) => (
    <div className={`flex flex-wrap gap-2 ${className}`} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {rowActions?.(u, setToggleError)}
      {toggleButton(u)}
    </div>
  );

  return (
    <Page title={title} subtitle={subtitle}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterPills label="Status" value={status} onChange={setStatus} options={['all', 'active', 'inactive']} />
          {extraFilters && <FilterPills label="Plan" value={extra} onChange={setExtra} options={extraFilters.options} />}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder="Name, phone or email" className="md:w-80" />
      </div>
      <div className="mt-4">
        <DataList
          rows={rows}
          loading={loading}
          error={error}
          emptyTitle="No one found"
          emptyIcon="person_search"
          onRowClick={(u) => navigate(`${basePath}/${u._id}`)}
          columns={[
            { key: 'name', header: 'Name', render: (u) => <><p className="font-medium text-ink-900">{u.fullName || '—'}</p><p className="text-xs text-ink-500">{u.email}</p></> },
            { key: 'phone', header: 'Phone', render: (u) => formatPhone(u.phone) || <span className="text-ink-500">No phone yet</span> },
            ...extraColumns,
            { key: 'joined', header: 'Registered', render: (u) => fmtShortDate(u.createdAt) },
            { key: 'status', header: 'Status', render: (u) => <Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge> },
            { key: 'actions', header: '', render: (u) => actions(u, 'justify-end'), className: 'text-right' },
          ]}
          card={(u) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-ink-900">{u.fullName || '—'}</p>
                <Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge>
              </div>
              <p className="break-all text-xs text-ink-500">{u.email}</p>
              <p className="text-xs text-ink-500">{formatPhone(u.phone) || 'No phone yet'} · joined {fmtShortDate(u.createdAt)}</p>
              {cardExtra && <div className="mt-1 text-xs text-ink-700">{cardExtra(u)}</div>}
              {actions(u, 'mt-2')}
            </>
          )}
        />
        <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
      </div>
    </Page>
  );
}
