import { Link } from 'react-router-dom';
import useOwnerHomestays from './useOwnerHomestays';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import Status from '../../components/common/Status';
import { inr } from '../../utils/format';
import usePlan from '../../hooks/usePlan';
import ProTag from '../../components/common/ProTag';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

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
  const { isPro } = usePlan();

  if (loading) return <div className="page"><PageSkeleton /></div>;
  if (error) return <p className="page text-sm text-red-600">{error}</p>;

  // Basic covers one homestay; adding more is Pro (the button leads to the upgrade prompt).
  const canAdd = isPro || homestays.length === 0;
  const addButton = (
    <Link to="/homestays/new" className={canAdd ? 'btn-primary' : 'btn-secondary'}>
      <Icon name="add" />
      Add homestay
      {!canAdd && <ProTag />}
    </Link>
  );

  // Basic plan: one homestay is listed; the others are saved but hidden.
  const unlisted = homestays.filter((h) => h.pausedForPlan).length;
  const listed = homestays.length - unlisted;

  return (
    <div className="page">
      <PageHeader
        title="My homestays"
        description={
          homestays.length === 0
            ? "You haven't listed a homestay yet"
            : `${listed} ${listed === 1 ? 'homestay' : 'homestays'} listed on phumsang.in${unlisted ? ` · ${unlisted} not listed` : ''}`
        }
        actions={homestays.length > 0 && addButton}
      />

      {unlisted > 0 && (
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-ink-700 sm:flex-row sm:items-center">
          <Icon name="workspace_premium" className="text-brand" />
          <p className="flex-1">
            The Basic plan covers one homestay. Upgrade to Pro to list and manage all {homestays.length}, or choose which one
            is listed on the Plan &amp; billing page.
          </p>
          <Link to="/plan" className="btn-primary h-9 px-4 text-xs">
            See Pro
          </Link>
        </div>
      )}

      {homestays.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="List your first homestay"
            subtitle="Add photos, prices and details to start taking bookings through Phumsang"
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
                  <img src={cldUrl(h.coverImage.url, 600)} loading="lazy" decoding="async" alt={h.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-300">
                    <Icon name="image" size={40} />
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-medium text-ink-900">{h.title}</h3>
                  {h.pausedForPlan ? (
                    <Status tone="amber" className="mt-1">
                      Not listed
                    </Status>
                  ) : (
                    <Status tone={homestayStatusTone[h.status]} className="mt-1">
                      {homestayStatusLabel[h.status] || h.status}
                    </Status>
                  )}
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
