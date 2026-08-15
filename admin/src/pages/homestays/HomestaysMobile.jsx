import useHomestaysFlow from './useHomestaysFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

export default function HomestaysMobile() {
  const { homestays, loading, error, togglingId, toggleStatus } = useHomestaysFlow();

  return (
    <div className="px-5 py-5">
      <h1 className="font-display text-2xl text-ink-900">Homestays</h1>
      <p className="mt-1 text-xs text-ink-500">All listed homestays across the platform.</p>

      {loading && <Loader label="Loading homestays..." />}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!loading && homestays.length === 0 && (
        <div className="mt-4">
          <EmptyState title="No homestays yet" />
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {homestays.map((h) => (
          <div key={h._id} className="card p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-ink-900">{h.title}</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                  h.status === 'active' ? 'bg-lake-100 text-lake-700' : 'bg-red-50 text-red-600'
                }`}
              >
                {h.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-500">{h.owner?.fullName || h.owner?.phone}</p>
            <p className="mt-1 text-xs text-ink-700">
              &#8377;{h.dayPrice} / &#8377;{h.nightPrice}
            </p>
            <button
              onClick={() => toggleStatus(h)}
              disabled={togglingId === h._id}
              className="btn-secondary mt-3 w-full !py-2"
            >
              {h.status === 'active' ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
