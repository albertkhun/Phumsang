import useHomestaysFlow from './useHomestaysFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

export default function HomestaysDesktop() {
  const { homestays, loading, error, togglingId, toggleStatus } = useHomestaysFlow();

  return (
    <div className="px-10 py-8">
      <h1 className="font-display text-3xl text-ink-900">Homestays</h1>
      <p className="mt-1 text-ink-500">All listed homestays across the platform.</p>

      {loading && <Loader label="Loading homestays..." />}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!loading && homestays.length === 0 && (
        <div className="mt-6">
          <EmptyState title="No homestays yet" />
        </div>
      )}

      {!loading && homestays.length > 0 && (
        <div className="card mt-6 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-sand-100 text-ink-500">
              <tr>
                <th className="px-5 py-3 font-medium">Title</th>
                <th className="px-5 py-3 font-medium">Owner</th>
                <th className="px-5 py-3 font-medium">Day / Night price</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {homestays.map((h) => (
                <tr key={h._id} className="border-t border-ink-500/10">
                  <td className="px-5 py-3 font-medium text-ink-900">{h.title}</td>
                  <td className="px-5 py-3 text-ink-700">
                    {h.owner?.fullName || h.owner?.phone}
                  </td>
                  <td className="px-5 py-3 text-ink-700">
                    &#8377;{h.dayPrice} / &#8377;{h.nightPrice}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        h.status === 'active'
                          ? 'bg-lake-100 text-lake-700'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {h.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => toggleStatus(h)}
                      disabled={togglingId === h._id}
                      className="text-sm font-medium text-lake-700 hover:underline"
                    >
                      {h.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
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
