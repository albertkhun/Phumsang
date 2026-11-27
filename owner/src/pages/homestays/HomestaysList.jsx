import { Link } from 'react-router-dom';
import useOwnerHomestays from './useOwnerHomestays';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import Status from '../../components/common/Status';
import { inr } from '../../utils/format';

export const homestayStatusTone = {
  active: 'teal',
  inactive: 'neutral',
  pending_review: 'amber',
};

export const homestayStatusLabel = {
  active: 'Active',
  inactive: 'Inactive',
  pending_review: 'Pending review',
};

export default function HomestaysList() {
  const { homestays, loading, error } = useOwnerHomestays();

  if (loading) return <Loader label="Loading your homestays" />;
  if (error) return <p className="page text-sm text-red-600">{error}</p>;

  const addButton = (
    <Link to="/homestays/new" className="btn-primary">
      <Icon name="add" />
      Add homestay
    </Link>
  );

  return (
    <div className="page">
      <PageHeader
        title="My homestay"
        description={
          homestays.length === 0
            ? "You haven't listed a homestay yet"
            : `${homestays.length} ${homestays.length === 1 ? 'homestay' : 'homestays'} listed on PhumdhiX`
        }
        actions={homestays.length > 0 && addButton}
      />

      {homestays.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="List your first homestay"
            subtitle="Add photos, prices and details to start taking bookings through PhumdhiX"
            action={addButton}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {homestays.map((h) => (
            <Link
              key={h._id}
              to={`/homestays/${h._id}`}
              className="card group overflow-hidden transition-colors hover:border-ink-300"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-sand-100">
                {h.coverImage?.url ? (
                  <img src={h.coverImage.url} alt={h.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-300">
                    <Icon name="image" size={40} />
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-medium text-ink-900">{h.title}</h3>
                  <Status tone={homestayStatusTone[h.status]} className="mt-1">
                    {homestayStatusLabel[h.status] || h.status}
                  </Status>
                </div>
                <p className="mt-1 flex items-center gap-1 text-sm text-ink-500">
                  <Icon name="location_on" size={16} />
                  <span className="truncate">{h.address}</span>
                </p>
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3 text-sm">
                  <div>
                    <dt className="text-xs text-ink-500">Day</dt>
                    <dd className="mt-0.5 text-ink-900">{inr(h.dayPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Night</dt>
                    <dd className="mt-0.5 text-ink-900">{inr(h.nightPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Guests</dt>
                    <dd className="mt-0.5 text-ink-900">Up to {h.maxGuests}</dd>
                  </div>
                </dl>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
