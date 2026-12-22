import { useEffect } from 'react';
import useIsMobile from '../../hooks/useIsMobile';
import { Link } from 'react-router-dom';
import EmptyState from '../common/EmptyState';
import Icon from '../common/Icon';
import { ListSkeleton } from '../common/Skeleton';

// Small shared building blocks for admin modules. Lists render as a table on
// desktop and as cards on mobile (same data, dedicated layout per device).

export function BackLink({ to, children }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-[44px] items-center gap-1 text-sm text-ink-500 transition-colors hover:text-ink-900 md:min-h-0"
    >
      <Icon name="arrow_back" size={16} />
      {children}
    </Link>
  );
}

// Page frame: title row (optional back link and actions) above the content.
export function Page({ title, subtitle, actions, back, aside, children }) {
  return (
    <div className="page">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {back && (
            <div className="mb-3">
              <BackLink to={back.to}>{back.label}</BackLink>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-ink-900 md:text-[28px]">{title}</h1>
            {aside}
          </div>
          {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="input pl-10"
      />
    </div>
  );
}

// Segmented filter. One row that scrolls sideways on phones instead of wrapping.
export function FilterPills({ options, value, onChange, label }) {
  return (
    <div className="scroll-row" role="group" aria-label={label}>
      <div className="segmented shrink-0">
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o;
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`segmented-item ${typeof o === 'string' ? 'capitalize' : ''} ${active ? 'segmented-item-active' : ''}`}
            >
              {opt.label}
              {opt.count !== undefined && <span className="ml-1.5 text-ink-500">{opt.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const statTones = {
  lake: { value: 'text-ink-900', icon: 'bg-lake-50 text-lake-800' },
  ink: { value: 'text-ink-900', icon: 'bg-sand-100 text-ink-700' },
  green: { value: 'text-green-700', icon: 'bg-green-50 text-green-700' },
  amber: { value: 'text-amber-700', icon: 'bg-amber-50 text-amber-700' },
  red: { value: 'text-red-600', icon: 'bg-red-50 text-red-600' },
};
export function StatCard({ label, value, hint, tone = 'lake', icon, to }) {
  const t = statTones[tone] || statTones.lake;
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-500 md:text-sm">{label}</p>
        {icon && (
          <span className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex ${t.icon}`}>
            <Icon name={icon} />
          </span>
        )}
      </div>
      <p className={`mt-1 text-xl font-semibold tabular-nums tracking-tight md:text-2xl ${t.value}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-500">{hint}</p>}
    </>
  );
  if (to) {
    return (
      <Link to={to} className="card block p-4 hover:shadow-md md:p-5">
        {body}
      </Link>
    );
  }
  return <div className="card p-4 md:p-5">{body}</div>;
}

const badgeTones = {
  green: 'bg-green-50 text-green-700',
  lake: 'bg-blue-50 text-blue-700',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
  violet: 'bg-violet-50 text-violet-700',
  blue: 'bg-blue-50 text-blue-700',
  ink: 'bg-sand-100 text-ink-700',
};
export function Badge({ tone = 'ink', children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeTones[tone] || badgeTones.ink}`}>
      {children}
    </span>
  );
}

/**
 * columns: [{ key, header, render?(row), className? }]
 * card(row) renders the mobile card; onRowClick(row) optional.
 */
export function DataList({ rows, columns, card, onRowClick, loading, error, emptyTitle = 'Nothing here yet', emptySubtitle, emptyIcon, rowKey = (r) => r._id }) {
  const isMobile = useIsMobile();
  if (loading && (!rows || rows.length === 0)) return <ListSkeleton mobile={isMobile && !!card} />;
  if (error) return <Notice tone="red">{error}</Notice>;
  if (!rows || rows.length === 0) return <EmptyState title={emptyTitle} subtitle={emptySubtitle} icon={emptyIcon} />;

  if (isMobile && card) {
    return (
      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            onKeyDown={onRowClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRowClick(row)) : undefined}
            role={onRowClick ? 'button' : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            className={`card p-4 ${onRowClick ? 'cursor-pointer transition-colors active:bg-sand-100' : ''}`}
          >
            {card(row)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-sand-50">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`th py-3 ${c.className || ''}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`border-t border-line first:border-t-0 ${onRowClick ? 'cursor-pointer transition-colors hover:bg-sand-50' : ''}`}
            >
              {columns.map((c) => (
                <td key={c.key} className={`px-4 py-3 align-top text-ink-700 ${c.className || ''}`}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// "Load more" under a paged list; hidden when there is nothing more.
export function LoadMore({ hasMore, loading, onClick }) {
  if (!hasMore) return null;
  return (
    <div className="mt-4 flex justify-center">
      <button type="button" className="btn-ghost" onClick={onClick} disabled={loading}>
        {loading ? 'Loading…' : 'Load more'}
      </button>
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex animate-fade items-end justify-center bg-ink-900/40 p-0 md:items-center md:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`max-h-[92dvh] w-full animate-rise overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-lift md:rounded-2xl md:p-6 ${wide ? 'md:max-w-4xl' : 'md:max-w-lg'}`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="btn-ghost -mr-2 -mt-2 h-11 w-11 shrink-0 px-0">
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink-700 disabled:opacity-50"
    >
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-lake-500' : 'bg-ink-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

const noticeTones = {
  lake: { box: 'border-blue-100 bg-blue-50 text-blue-900', icon: 'info' },
  amber: { box: 'border-amber-100 bg-amber-50 text-amber-900', icon: 'warning' },
  red: { box: 'border-red-100 bg-red-50 text-red-800', icon: 'error' },
  green: { box: 'border-green-100 bg-green-50 text-green-900', icon: 'check_circle' },
};
export function Notice({ tone = 'lake', children }) {
  const t = noticeTones[tone] || noticeTones.lake;
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${t.box}`}>
      <Icon name={t.icon} className="mt-px" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// Debounced value for search boxes.
export { default as useDebounced } from './useDebounced';
