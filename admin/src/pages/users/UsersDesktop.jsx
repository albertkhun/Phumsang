import useUsersFlow from './useUsersFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const filters = ['all', 'guest', 'owner', 'admin'];

export default function UsersDesktop() {
  const { roleFilter, setRoleFilter, users, loading, error, togglingId, toggleActive } =
    useUsersFlow();

  return (
    <div className="px-10 py-8">
      <h1 className="font-display text-3xl text-ink-900">Users</h1>
      <p className="mt-1 text-ink-500">All registered platform users.</p>

      <div className="mt-6 flex gap-2">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setRoleFilter(f)}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize ${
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
        <div className="mt-6">
          <EmptyState title="No users found" />
        </div>
      )}

      {!loading && users.length > 0 && (
        <div className="card mt-6 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-sand-100 text-ink-500">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Phone</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-t border-ink-500/10">
                  <td className="px-5 py-3 font-medium text-ink-900">{u.fullName || '—'}</td>
                  <td className="px-5 py-3 text-ink-700">{u.phone}</td>
                  <td className="px-5 py-3 capitalize text-ink-700">{u.role}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        u.isActive ? 'bg-lake-100 text-lake-700' : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {u.role !== 'admin' && (
                      <button
                        onClick={() => toggleActive(u)}
                        disabled={togglingId === u._id}
                        className="text-sm font-medium text-lake-700 hover:underline"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
