import useApplicationsFlow from './useApplicationsFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const filters = ['pending', 'approved', 'rejected', 'all'];

export default function ApplicationsDesktop() {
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
    <div className="px-10 py-8">
      <h1 className="font-display text-3xl text-ink-900">Partner Applications</h1>
      <p className="mt-1 text-ink-500">Approve to grant Owner Portal access.</p>

      <div className="mt-6 flex gap-2">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize ${
              statusFilter === f ? 'bg-lake-600 text-white' : 'bg-white text-ink-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-4">
        {loading && <Loader label="Loading applications..." />}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!loading && applications.length === 0 && (
          <EmptyState title="No applications" subtitle="Nothing to review right now." />
        )}
        {applications.map((app) => (
          <div key={app._id} className="card flex items-center justify-between p-5">
            <div className="flex gap-4">
              {app.photos?.[0]?.url && (
                <img
                  src={app.photos[0].url}
                  alt=""
                  className="h-20 w-20 rounded-lg object-cover"
                />
              )}
              <div>
                <h3 className="font-display text-lg text-ink-900">{app.homestayName}</h3>
                <p className="mt-1 text-sm text-ink-700">{app.fullName}</p>
                <p className="text-sm text-ink-500">{app.contactNumber}</p>
                <span className="mt-2 inline-block rounded-full bg-ink-500/10 px-2.5 py-0.5 text-xs capitalize text-ink-700">
                  {app.status}
                </span>
              </div>
            </div>

            {app.status === 'pending' && (
              <div className="flex gap-2">
                <button
                  onClick={() => handleReject(app._id)}
                  disabled={actingId === app._id}
                  className="btn-secondary !py-2 !text-red-600"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleApprove(app._id)}
                  disabled={actingId === app._id}
                  className="btn-primary !py-2"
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
