import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setUserStatus } from '../../api/adminApi';
import { Page, SearchInput, Tabs, Toolbar, SelectFilter, DataList, Status, LoadMore, toast, useDebounced } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import { fmtShortDate, formatPhone } from '../../utils/format';

// Shared list for the Customers and Owners pages.
// extraFilters: { param, label, options }: a second filter beside the search.
// rowActions(user, onError): extra buttons beside Activate/Deactivate.
export default function PeopleList({ title, subtitle, fetcher, basePath, extraFilters, extraColumns = [], cardExtra, rowActions }) {
  const [status, setStatus] = useState('all');
  const [extra, setExtra] = useState('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [togglingId, setTogglingId] = useState(null);
  const navigate = useNavigate();

  const params = useMemo(
    () => ({ status, q: debouncedQ, ...(extraFilters ? { [extraFilters.param]: extra } : {}) }),
    [status, debouncedQ, extra, extraFilters]
  );
  const { rows, setRows, loading, loadingMore, error, hasMore, loadMore } = usePagedList(fetcher, params);

  const setActive = async (u, isActive, undo) => {
    setTogglingId(u._id);
    // Show the new status straight away; undo it if the server refuses.
    const flip = (to) => setRows((prev) => prev.map((r) => (r._id === u._id ? { ...r, isActive: to } : r)));
    flip(isActive);
    try {
      await setUserStatus(u._id, isActive);
      toast(`${u.fullName || u.email} ${isActive ? 'activated' : 'deactivated'}`, { undo });
    } catch (err) {
      flip(!isActive);
      toast(err.message, { error: true });
    } finally {
      setTogglingId(null);
    }
  };
  const toggle = (e, u) => {
    e.stopPropagation();
    setActive(u, !u.isActive, () => setActive(u, u.isActive));
  };
  // Clicks and key presses here must not also open the row.
  const actions = (u, className) => (
    <div className={`flex gap-2 ${className}`} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {rowActions?.(u, (message) => toast(message, { error: true }))}
      <button
        type="button"
        onClick={(e) => toggle(e, u)}
        disabled={togglingId === u._id}
        aria-label={`${u.isActive ? 'Deactivate' : 'Activate'} ${u.fullName || u.email}`}
        className={u.isActive ? 'btn-row-danger' : 'btn-row'}
      >
        {u.isActive ? 'Deactivate' : 'Activate'}
      </button>
    </div>
  );
  const accountStatus = (u) => <Status tone={u.isActive ? 'ok' : 'bad'}>{u.isActive ? 'Active' : 'Deactivated'}</Status>;

  return (
    <Page title={title} subtitle={subtitle}>
      <Tabs label="Status" value={status} onChange={setStatus} options={['all', 'active', 'inactive']} />
      <Toolbar
        search={<SearchInput value={q} onChange={setQ} placeholder="Name, phone or email" />}
        active={extra !== 'all' ? 1 : 0}
      >
        {extraFilters && <SelectFilter label={extraFilters.label} value={extra} onChange={setExtra} options={extraFilters.options} />}
      </Toolbar>
      <DataList
        rows={rows}
        loading={loading}
        error={error}
        emptyTitle="No one found"
        onRowClick={(u) => navigate(`${basePath}/${u._id}`)}
        columns={[
          { key: 'name', header: 'Name', render: (u) => <><p className="font-medium text-ink-900">{u.fullName || 'No name'}</p><p className="sub [overflow-wrap:anywhere]">{u.email}</p></> },
          { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', render: (u) => formatPhone(u.phone) || <span className="text-ink-500">None yet</span> },
          ...extraColumns,
          { key: 'joined', header: 'Registered', className: 'whitespace-nowrap', render: (u) => fmtShortDate(u.createdAt) },
          { key: 'status', header: 'Status', render: accountStatus },
          { key: 'actions', header: <span className="sr-only">Actions</span>, render: (u) => actions(u, 'justify-end') },
        ]}
        card={(u) => (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate font-medium text-ink-900">{u.fullName || 'No name'}</p>
              {accountStatus(u)}
            </div>
            <p className="break-all text-ink-700">{u.email}</p>
            <p className="text-ink-700">{formatPhone(u.phone) || 'No phone yet'}</p>
            {cardExtra && <div className="mt-0.5 text-ink-700">{cardExtra(u)}</div>}
            {actions(u, 'mt-2')}
          </>
        )}
      />
      <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
    </Page>
  );
}
