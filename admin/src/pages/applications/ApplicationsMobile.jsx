import useApplicationsFlow from './useApplicationsFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const filters = ['pending', 'approved', 'rejected', 'all'];

export default function ApplicationsMobile() {
  const {
    statusFilter,
    setStatusFilter,
    applications,
    loading,
    error,
    actingId,
    handleApprove,
    handleReject,
  } = useApplicationsFlow();

  return (
    <div className="px-5 py-5">
      <h1 className="font-display text-2xl text-ink-900">Partner Applications</h1>

      <div className="mt-4 flex gap-2 overflow-x-auto">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium capitalize ${
              statusFilter === f ? 'bg-lake-600 text-white' : 'bg-white text-ink-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {loading && <Loader label="Loading applications..." />}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!loading && applications.length === 0 && <EmptyState title="No applications" />}
        {applications.map((app) => (
          <div key={app._id} className="card p-4">
            <div className="flex gap-3">
              {app.photos?.[0]?.url && (
                <img src={app.photos[0].url} alt="" className="h-16 w-16 rounded-lg object-cover" />
              )}
              <div>
                <h3 className="font-display text-base text-ink-900">{app.homestayName}</h3>
                <p className="text-sm text-ink-700">{app.fullName}</p>
                <p className="text-xs text-ink-500">{app.contactNumber}</p>
              </div>
            </div>
            <span className="mt-2 inline-block rounded-full bg-ink-500/10 px-2.5 py-0.5 text-xs capitalize text-ink-700">
              {app.status}
            </span>

            {app.status === 'pending' && (
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => handleReject(app._id)}
                  disabled={actingId === app._id}
                  className="btn-secondary flex-1 !py-2 !text-red-600"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleApprove(app._id)}
                  disabled={actingId === app._id}
                  className="btn-primary flex-1 !py-2"
                >
                  {actingId === app._id ? 'Working...' : 'Approve'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
