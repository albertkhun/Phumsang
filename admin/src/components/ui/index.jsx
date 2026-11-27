import { useEffect } from 'react';
import useIsMobile from '../../hooks/useIsMobile';
import Loader from '../common/Loader';
import EmptyState from '../common/EmptyState';

// Small shared building blocks for admin modules. Lists render as a table on
// desktop and as cards on mobile (same data, dedicated layout per device).

export function Page({ title, subtitle, actions, children }) {
  return (
    <div className="px-4 py-6 md:px-10 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl text-ink-900 md:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-500 md:text-base">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="mt-5 md:mt-6">{children}</div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pill-input w-full pl-10"
      />
    </div>
  );
}

export function FilterPills({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition ${
              value === opt.value ? 'bg-lake-600 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-500/10 hover:bg-lake-50'
            }`}
          >
            {opt.label}
            {opt.count !== undefined && <span className="ml-1.5 opacity-70">{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = 'lake' }) {
  const tones = {
    lake: 'text-lake-700',
    amber: 'text-amber-700',
    green: 'text-green-700',
    red: 'text-red-600',
    ink: 'text-ink-900',
  };
  return (
    <div className="card p-4 md:p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold ${tones[tone] || tones.lake}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

const badgeTones = {
  green: 'bg-green-50 text-green-700',
  lake: 'bg-lake-50 text-lake-700',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-red-50 text-red-600',
  violet: 'bg-closed-50 text-closed-600',
  ink: 'bg-ink-500/10 text-ink-700',
};
export function Badge({ tone = 'ink', children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

/**
 * columns: [{ key, header, render?(row), className? }]
 * card(row) renders the mobile card; onRowClick(row) optional.
 */
export function DataList({ rows, columns, card, onRowClick, loading, error, emptyTitle = 'Nothing here yet', emptySubtitle, rowKey = (r) => r._id }) {
  const isMobile = useIsMobile();
  if (loading && (!rows || rows.length === 0)) return <Loader />;
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!rows || rows.length === 0) return <EmptyState title={emptyTitle} subtitle={emptySubtitle} />;

  if (isMobile && card) {
    return (
      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`card p-4 ${onRowClick ? 'cursor-pointer active:bg-lake-50' : ''}`}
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
        <thead className="bg-sand-100 text-ink-500">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`whitespace-nowrap px-4 py-3 font-medium ${c.className || ''}`}>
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
              className={`border-t border-ink-500/10 ${onRowClick ? 'cursor-pointer hover:bg-lake-50/60' : ''}`}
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

export function Modal({ open, title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-900/40 p-0 md:items-center md:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-lift md:rounded-2xl md:p-6 ${wide ? 'md:max-w-4xl' : 'md:max-w-lg'}`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-xl text-ink-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-ink-500 hover:text-ink-900">
            &times;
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
      <span className="mb-1.5 block text-sm font-medium text-ink-700">{label}</span>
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
      className="inline-flex items-center gap-2 text-sm text-ink-700 disabled:opacity-50"
    >
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-lake-600' : 'bg-ink-500/25'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

export function Notice({ tone = 'lake', children }) {
  const tones = {
    lake: 'bg-lake-50 text-lake-800',
    amber: 'bg-amber-50 text-amber-800',
    red: 'bg-red-50 text-red-700',
    green: 'bg-green-50 text-green-800',
  };
  return <div className={`rounded-lg px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}

// Debounced value for search boxes.
export { default as useDebounced } from './useDebounced';
