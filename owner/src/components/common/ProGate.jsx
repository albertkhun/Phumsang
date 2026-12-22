import { createContext, useContext } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import usePlan from '../../hooks/usePlan';
import { PageSkeleton } from './Skeleton';

// Pro-only pages (Customers, Reports).
//   Pro                → the page.
//   Basic, had Pro     → the page, view-only (banner; exports off).
//   Basic, never Pro   → an upgrade prompt instead of the page.
const ReadOnlyContext = createContext(false);

/** True when a Pro page is shown view-only (the owner's Pro has ended). */
export const usePlanReadOnly = () => useContext(ReadOnlyContext);

export default function ProGate({ feature, description, children }) {
  const { isPro, hadPro, loading } = usePlan();
  if (loading) return <div className="page"><PageSkeleton /></div>;

  if (isPro) return children;

  if (hadPro) {
    return (
      <ReadOnlyContext.Provider value>
        <div className="mx-auto w-full max-w-screen-2xl px-4 pt-6 md:px-8">
          <div className="flex flex-col gap-3 rounded-xl border border-accent-400/40 bg-accent-50 p-4 text-sm text-accent-600 sm:flex-row sm:items-center">
            <Icon name="visibility" />
            <p className="flex-1">
              {feature} is view-only on the Basic plan. Renew Pro to work with it again and download exports.
            </p>
            <Link to="/plan" className="btn-primary h-9 px-4 text-xs">
              Renew Pro
            </Link>
          </div>
        </div>
        {children}
      </ReadOnlyContext.Provider>
    );
  }

  return <ProUpsell feature={feature} description={description} />;
}

/** Upgrade prompt shown in place of a Pro-only page. */
export function ProUpsell({ feature, description }) {
  return (
    <div className="page">
      <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-[#e85d04] via-[#fb923c] to-[#f59e0b] text-white shadow-brand">
          <Icon name="workspace_premium" size={28} />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.08em] text-brand">Pro feature</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-ink-900">{feature}</h1>
        <p className="mt-2 text-sm text-ink-500">{description}</p>
        <Link to="/plan" className="btn-primary mt-6">
          <Icon name="bolt" />
          Upgrade to Pro
        </Link>
      </div>
    </div>
  );
}

// "Add homestay" for Basic owners who already have one: managing several
// homestays in one portal is a Pro feature.
export function AddHomestayGate({ children }) {
  const { canAddHomestay, loading } = usePlan();
  if (loading) return <div className="page"><PageSkeleton /></div>;
  if (canAddHomestay) return children;
  return (
    <ProUpsell
      feature="Manage several homestays"
      description="The Basic plan covers one homestay. Upgrade to Pro to add more homestays, list them all on phumsang.in and manage them from one portal."
    />
  );
}
