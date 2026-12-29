import { Link } from 'react-router-dom';

// Editorial page title block: small terracotta eyebrow, large serif title
// (pass an <em> inside `title` for the coloured accent word), optional lead text.
export function PageHeader({ eyebrow, title, text, action, className = '' }) {
  return (
    <header className={`mb-10 flex flex-col gap-5 md:mb-14 md:flex-row md:items-end md:justify-between ${className}`}>
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
        <h1 className="font-display-lg-mobile text-[36px] font-bold leading-[1.05] tracking-[-0.025em] text-on-surface md:text-[56px] [&_em]:not-italic [&_em]:text-primary">
          {title}
        </h1>
        {text && <p className="mt-4 font-body-md text-[15px] text-on-surface-variant md:text-[17px]">{text}</p>}
      </div>
      {action}
    </header>
  );
}

export function EmptyState({ icon = 'water', title, text, actionLabel, actionTo, tone = 'neutral' }) {
  const ring = tone === 'error' ? 'bg-error-container text-error' : 'bg-tertiary-container text-tertiary';
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-dashed border-outline-variant px-6 py-14 text-center">
      <span className={`mb-5 flex h-14 w-14 items-center justify-center rounded-full ${ring}`}>
        <span className="material-symbols-outlined text-[26px]">{icon}</span>
      </span>
      {title && <h2 className="font-headline-md text-[22px] font-bold text-on-surface">{title}</h2>}
      {text && <p className="mt-2 font-body-md text-[15px] text-on-surface-variant">{text}</p>}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn-primary mt-6 text-[14px]">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg border-[1.5px] border-[#f0f0f0] bg-white">
      <div className="aspect-[4/3] bg-gray-100" />
      <div className="space-y-2.5 px-3.5 pb-3.5 pt-3.5">
        <div className="h-4 w-3/4 rounded-[6px] bg-gray-100" />
        <div className="h-3 w-1/2 rounded-[6px] bg-gray-100" />
        <div className="h-9 w-full rounded-[6px] bg-gray-100" />
      </div>
    </div>
  );
}

// "Load more" under a card grid, with the reason when a page failed to load.
export function LoadMore({ hasMore, loading, error, onClick }) {
  if (!hasMore) return null;
  return (
    <div className="mt-12 flex flex-col items-center gap-3">
      {error && <p role="alert" className="font-body-md text-[14px] text-error">{error}</p>}
      <button type="button" onClick={onClick} disabled={loading} className="btn-ghost text-[14px] disabled:opacity-50">
        {loading ? 'Loading…' : 'Load more'}
      </button>
    </div>
  );
}

export const CARD_GRID = 'grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3';

const STATUS_CHIP = {
  confirmed: { label: 'Confirmed', cls: 'bg-secondary-container text-on-secondary-container', icon: 'check_circle' },
  completed: { label: 'Completed', cls: 'bg-surface-container-high text-on-surface-variant', icon: 'task_alt' },
  cancelled: { label: 'Cancelled', cls: 'bg-error-container text-on-error-container', icon: 'cancel' },
  pending_payment: { label: 'Pending payment', cls: 'bg-tertiary-container text-on-tertiary-container', icon: 'schedule' },
  expired: { label: 'Expired', cls: 'bg-surface-container-high text-on-surface-variant', icon: 'timer_off' },
};

export function StatusChip({ status, label }) {
  const chip = STATUS_CHIP[status] || STATUS_CHIP.completed;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-body-md text-[12px] font-semibold ${chip.cls}`}>
      <span className="material-symbols-outlined filled text-[14px]">{chip.icon}</span>
      {label || chip.label}
    </span>
  );
}
