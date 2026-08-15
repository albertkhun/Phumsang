import { Link } from 'react-router-dom';
import useOwnerHomestays from './useOwnerHomestays';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const statusStyles = {
  active: 'bg-lake-50 text-lake-700',
  inactive: 'bg-sand-200 text-ink-700',
  pending_review: 'bg-accent-100 text-accent-600',
};

const statusLabel = {
  active: 'Active',
  inactive: 'Inactive',
  pending_review: 'Pending Review',
};

export default function HomestaysList() {
  const { homestays, loading, error } = useOwnerHomestays();

  if (loading) return <Loader label="Loading your homestays..." />;
  if (error) return <p className="p-6 md:p-10 text-red-600">{error}</p>;

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">My Homestays</h1>
          <p className="mt-1 text-sm text-ink-500">
            {homestays.length === 0
              ? "You haven't listed a homestay yet."
              : `${homestays.length} homestay${homestays.length === 1 ? '' : 's'} listed on PhumdhiX.`}
          </p>
        </div>
        <Link to="/homestays/new" className="btn-primary flex items-center justify-center gap-2">
          <PlusIcon className="h-4 w-4" />
          Add New Homestay
        </Link>
      </div>

      {homestays.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="List your first homestay"
            subtitle="Add photos, pricing and details to start receiving bookings through PhumdhiX."
            action={
              <Link to="/homestays/new" className="btn-primary mt-4 inline-flex items-center gap-2">
                <PlusIcon className="h-4 w-4" />
                Add New Homestay
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 md:mt-8">
          {homestays.map((h) => (
            <Link
              key={h._id}
              to={`/homestays/${h._id}`}
              className="card group overflow-hidden transition hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-sand-100">
                {h.coverImage?.url ? (
                  <img
                    src={h.coverImage.url}
                    alt={h.title}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-500">
                    <ImageIcon className="h-10 w-10" />
                  </div>
                )}
                <span
                  className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    statusStyles[h.status] || 'bg-sand-200 text-ink-700'
                  }`}
                >
                  {statusLabel[h.status] || h.status}
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-display text-base font-bold text-ink-900">{h.title}</h3>
                <p className="mt-1 flex items-center gap-1 text-sm text-ink-500">
                  <PinIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{h.address}</span>
                </p>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-ink-700">
                    Up to <span className="font-semibold">{h.maxGuests}</span> guests
                  </span>
                  <span className="font-semibold text-lake-700">
                    ₹{h.dayPrice}
                    <span className="font-normal text-ink-500">/day</span>
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function PlusIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}
function PinIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11Z" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}
function ImageIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 15l-5-5-4 4-3-3-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
