import useUsersFlow from './useUsersFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const filters = ['all', 'guest', 'owner', 'admin'];

export default function UsersMobile() {
  const { roleFilter, setRoleFilter, users, loading, error, togglingId, toggleActive } =
    useUsersFlow();

  return (
    <div className="px-5 py-5">
      <h1 className="font-display text-2xl text-ink-900">Users</h1>

      <div className="mt-4 flex gap-2 overflow-x-auto">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setRoleFilter(f)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium capitalize ${
              roleFilter === f ? 'bg-lake-600 text-white' : 'bg-white text-ink-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading && <Loader label="Loading users..." />}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!loading && users.length === 0 && (
        <div className="mt-4">
          <EmptyState title="No users found" />
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {users.map((u) => (
          <div key={u._id} className="card p-4">
            <div className="flex items-center justify-between">
              <p className="font-medium text-ink-900">{u.fullName || '—'}</p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  u.isActive ? 'bg-lake-100 text-lake-700' : 'bg-red-50 text-red-600'
                }`}
              >
                {u.isActive ? 'Active' : 'Deactivated'}
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-500">{u.phone}</p>
            <p className="mt-0.5 text-xs capitalize text-ink-500">{u.role}</p>
            {u.role !== 'admin' && (
              <button
                onClick={() => toggleActive(u)}
                disabled={togglingId === u._id}
                className="btn-secondary mt-3 w-full !py-2"
              >
                {u.isActive ? 'Deactivate' : 'Activate'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
