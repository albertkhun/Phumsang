import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setUserStatus } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, useDebounced } from '../../components/ui';
import { fmtShortDate, formatPhone } from '../../utils/format';

// Shared list for Customer Management and Owner Management.
export default function PeopleList({ title, subtitle, fetcher, basePath, extraFilters, extraColumns = [], cardExtra }) {
  const [status, setStatus] = useState('all');
  const [extra, setExtra] = useState('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState(null);
  const navigate = useNavigate();

  const load = useCallback(() => {
    setLoading(true);
    fetcher({ status, q: debouncedQ, ...(extraFilters ? { [extraFilters.param]: extra } : {}) })
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [fetcher, status, debouncedQ, extra, extraFilters]);
  useEffect(load, [load]);

  const toggle = async (e, u) => {
    e.stopPropagation();
    setTogglingId(u._id);
    try {
      await setUserStatus(u._id, !u.isActive);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingId(null);
    }
  };
  const toggleButton = (u) => (
    <button
      onClick={(e) => toggle(e, u)}
      disabled={togglingId === u._id}
      className={`rounded-full px-3 py-1.5 text-xs font-medium ${u.isActive ? 'bg-red-50 text-red-600' : 'bg-lake-50 text-lake-700'}`}
    >
      {u.isActive ? 'Deactivate' : 'Activate'}
    </button>
  );

  return (
    <Page title={title} subtitle={subtitle}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterPills value={status} onChange={setStatus} options={['all', 'active', 'inactive']} />
          {extraFilters && <FilterPills value={extra} onChange={setExtra} options={extraFilters.options} />}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder="Name, phone or email" className="md:w-80" />
      </div>
      <div className="mt-4">
        <DataList
          rows={rows}
          loading={loading}
          error={error}
          emptyTitle="No one found"
          onRowClick={(u) => navigate(`${basePath}/${u._id}`)}
          columns={[
            { key: 'name', header: 'Name', render: (u) => <><p className="font-medium text-ink-900">{u.fullName || '—'}</p><p className="text-xs text-ink-500">{u.email}</p></> },
            { key: 'phone', header: 'Phone', render: (u) => formatPhone(u.phone) || <span className="text-ink-500">No phone yet</span> },
            ...extraColumns,
            { key: 'joined', header: 'Registered', render: (u) => fmtShortDate(u.createdAt) },
            { key: 'status', header: 'Status', render: (u) => <Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge> },
            { key: 'actions', header: '', render: toggleButton, className: 'text-right' },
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
              <div className="mt-2">{toggleButton(u)}</div>
            </>
          )}
        />
      </div>
    </Page>
  );
}
