import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useIsMobile from '../../hooks/useIsMobile';
import EmptyState from '../common/EmptyState';
import Icon from '../common/Icon';
import { ListSkeleton } from '../common/Skeleton';
import { Sheet } from './Sheet';

// Shared building blocks. A page is a light grey sheet with white cards on it:
// one card per topic, hairlines inside a card. Only a layer that floats (panel,
// question, menu, message) casts a real shadow.

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="press -ml-1 inline-flex min-h-[44px] items-center gap-0.5 rounded pr-2 text-sm font-medium text-lake-700 hover:text-lake-900 md:min-h-[28px]">
      <Icon name="chevron_left" size={20} />
      {children}
    </Link>
  );
}

// Page frame: title row (optional back link and actions) above the content.
// aside sits beside the title: the record's status.
export function Page({ title, subtitle, actions, back, aside, children }) {
  return (
    <div className="page">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        <div className="min-w-0">
          {back && (
            <div className="mb-0.5">
              <BackLink to={back.to}>{back.label}</BackLink>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-2xl font-bold text-ink-900 [overflow-wrap:anywhere]">{title}</h1>
            {aside}
          </div>
          {subtitle && <div className="mt-1 max-w-2xl text-sm text-ink-500 [overflow-wrap:anywhere]">{subtitle}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="mt-5">{children}</div>
    </div>
  );
}

// True inside a Section, so a list there doesn't draw a card of its own.
const InCard = createContext(false);

// A titled card. flush: the content runs to the card's edges (tables, rows).
export function Section({ title, note, actions, flush = false, className = '', children }) {
  return (
    <section className={`card min-w-0 overflow-hidden ${className}`}>
      <div className="flex min-h-[3.25rem] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-2 md:px-5">
        <h2 className="text-base font-semibold text-ink-900">{title}</h2>
        {actions}
      </div>
      {note && <p className="-mt-1 max-w-prose px-4 pb-2 text-sm text-ink-500 md:px-5">{note}</p>}
      <div className={flush ? '' : 'px-4 pb-4 pt-1 md:px-5 md:pb-5'}>
        <InCard.Provider value>{children}</InCard.Provider>
      </div>
    </section>
  );
}

// Label and value rows. items: [label, value] pairs; falsy items are skipped.
export function Facts({ items, className = '' }) {
  return (
    <dl className={`divide-y divide-line text-sm ${className}`}>
      {items.filter(Boolean).map(([label, value]) => (
        <div key={label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2.5 first:pt-1 last:pb-0">
          <dt className="text-ink-500">{label}</dt>
          <dd className="min-w-0 text-ink-900 [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Amounts added up like a bill. rows: { label, value, note?, total? }
export function Tally({ rows }) {
  return (
    <dl className="text-sm">
      {rows.filter(Boolean).map((r) => (
        <div
          key={r.label}
          className={`flex items-baseline justify-between gap-4 py-2.5 first:pt-1 last:pb-0 ${r.total ? 'border-t border-ink-300 text-base font-semibold' : 'border-t border-line first:border-t-0'}`}
        >
          <dt className={r.total ? 'text-ink-900' : 'text-ink-700'}>
            {r.label}
            {r.note && <span className="sub block font-normal">{r.note}</span>}
          </dt>
          <dd className="shrink-0 text-ink-900">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Key numbers, a small card each. items: { label, value, hint?, to? }
// With `to`, the whole card is the link.
export function Figures({ items, large = false }) {
  const shown = items.filter(Boolean);
  return (
    <dl className={`grid grid-cols-2 gap-2.5 md:gap-3 ${large ? 'lg:grid-cols-4' : 'md:grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))]'}`}>
      {shown.map((f, i) => (
        <div
          key={f.label}
          className={`card relative min-w-0 px-4 py-3 ${large ? 'md:px-5 md:py-4' : ''} ${f.to ? 'press hover:bg-wash-50' : ''} ${i === shown.length - 1 && i % 2 === 0 ? large ? 'max-lg:col-span-2' : 'max-md:col-span-2' : ''}`}
        >
          <dt className={large ? 'text-sm text-ink-700' : 'text-xs text-ink-500'}>
            {f.to ? <Link to={f.to} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-lake-700">{f.label}</Link> : f.label}
          </dt>
          <dd className={`mt-1 font-semibold text-ink-900 ${large ? 'text-2xl' : 'text-lg'}`}>{f.value}</dd>
          {f.hint && <dd className="sub">{f.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="input !pl-9"
      />
    </div>
  );
}

const optionOf = (o) => (typeof o === 'string' ? { value: o, label: o.charAt(0).toUpperCase() + o.slice(1) } : o);

// The main filter of a list. It scrolls sideways when it doesn't fit.
export function Tabs({ options, value, onChange, label = 'Show' }) {
  const scroller = useRef(null);
  // A link can open a page on a tab that starts out of sight.
  useEffect(() => {
    const el = scroller.current?.querySelector('[aria-pressed="true"]');
    if (el) scroller.current.scrollLeft = el.offsetLeft - (scroller.current.clientWidth - el.offsetWidth) / 2;
  }, []);
  return (
    <div ref={scroller} className="relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
      <div role="group" aria-label={label} className="segments">
        {options.map((o) => {
          const opt = optionOf(o);
          return (
            <button key={opt.value} type="button" aria-pressed={value === opt.value} onClick={() => onChange(opt.value)} className="segment">
              {opt.label}
              {opt.count !== undefined && <span className="ml-1.5 font-normal text-ink-700">{opt.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Search box and secondary filters, under the tabs. On phones the filters
// fold behind a button so the list starts higher; active is how many are set.
export function Toolbar({ search, active = 0, note, children }) {
  const [open, setOpen] = useState(active > 0);
  return (
    <div className="flex flex-wrap items-center gap-2 py-3 md:gap-3">
      {search && <div className="min-w-0 flex-1 md:w-80 md:flex-none">{search}</div>}
      {search && children && (
        <button type="button" className="btn-secondary md:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
          Filters{active > 0 && ` (${active})`}
        </button>
      )}
      <div className={`${open || !search ? 'flex' : 'hidden'} w-full flex-wrap items-center gap-2 md:contents`}>{children}</div>
      {note && <p className="sub ml-auto max-md:w-full">{note}</p>}
    </div>
  );
}

export function SelectFilter({ label, value, onChange, options }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink-500 md:flex-none">
      <span className="shrink-0">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input md:w-auto">
        {options.map((o) => {
          const opt = optionOf(o);
          return <option key={opt.value} value={opt.value}>{opt.label}</option>;
        })}
      </select>
    </label>
  );
}

export function DateRange({ label, from, to, onFrom, onTo }) {
  return (
    <div className="flex w-full items-center gap-2 text-sm text-ink-500 md:w-auto" role="group" aria-label={label}>
      <span className="shrink-0">{label}</span>
      <input type="date" aria-label={`${label}, from`} value={from} onChange={(e) => onFrom(e.target.value)} className="input min-w-0 md:w-auto" />
      <span>to</span>
      <input type="date" aria-label={`${label}, to`} value={to} onChange={(e) => onTo(e.target.value)} className="input min-w-0 md:w-auto" />
    </div>
  );
}

// A choice between a few short options inside a form.
export function Choice({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="segments max-w-full flex-wrap">
      {options.map((o) => {
        const opt = optionOf(o);
        return (
          <button key={opt.value} type="button" aria-pressed={value === opt.value} onClick={() => onChange(opt.value)} className="segment">
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const statusTones = {
  ok: 'bg-ok-wash text-ok',
  warn: 'bg-warn-wash text-warn',
  bad: 'bg-bad-wash text-bad',
  mute: 'bg-wash-100 text-ink-500',
  ink: 'bg-wash-100 text-ink-900',
};

// A record's state: always the words, with a soft colour behind them.
export function Status({ tone = 'ink', children }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${statusTones[tone] || statusTones.ink}`}>{children}</span>
  );
}

// A short label attached to a name (Pro, Offline).
export function Tag({ children }) {
  return <span className="inline-block whitespace-nowrap rounded-sm border border-ink-300 px-1.5 text-xs text-ink-700">{children}</span>;
}

/**
 * Table on desktop, compact rows on phones (same data, a layout for each).
 * columns: [{ key, header, render?(row), className?, num? }]  num = right-aligned figures
 * card(row) renders the phone row; onRowClick(row) optional.
 */
export function DataList({ rows, columns, card, onRowClick, loading, error, emptyTitle = 'Nothing here yet', emptySubtitle, rowKey = (r) => r._id }) {
  const isMobile = useIsMobile();
  // Inside a Section the card is already there.
  const frame = useContext(InCard) ? '' : 'card';
  if (loading && (!rows || rows.length === 0)) return <div className={`overflow-hidden ${frame}`}><ListSkeleton /></div>;
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!rows || rows.length === 0) return <div className={frame}><EmptyState title={emptyTitle} subtitle={emptySubtitle} /></div>;

  // Only keys pressed on the row itself: not on a button or link inside it.
  const rowProps = (row) =>
    onRowClick
      ? {
          tabIndex: 0,
          onClick: () => onRowClick(row),
          onKeyDown: (e) => {
            if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            onRowClick(row);
          },
        }
      : {};

  if (isMobile && card) {
    return (
      <div className={`divide-y divide-line overflow-hidden ${frame}`}>
        {rows.map((row) => (
          <div key={rowKey(row)} role={onRowClick ? 'button' : undefined} {...rowProps(row)} className={`px-4 py-3 ${onRowClick ? 'row cursor-pointer' : ''}`}>
            {card(row)}
          </div>
        ))}
      </div>
    );
  }

  const cell = (c) => `${c.num ? 'whitespace-nowrap text-right' : ''} ${c.className || ''}`;
  return (
    <div className={`relative overflow-x-auto ${frame}`}>
      <table className="rows w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`whitespace-nowrap px-3 py-2.5 text-xs font-medium text-ink-500 ${cell(c)}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} {...rowProps(row)} className={`border-b border-line ${onRowClick ? 'row cursor-pointer' : ''}`}>
              {columns.map((c) => (
                <td key={c.key} className={`px-3 py-2.5 align-top text-ink-700 ${cell(c)}`}>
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
    <button type="button" className="btn-secondary mt-4" onClick={onClick} disabled={loading}>
      {loading ? 'Loading…' : 'Load more'}
    </button>
  );
}

// A record or a form, in a panel. Title and footer stay in view while the body
// scrolls. error shows above the footer buttons, so a failed save is visible
// wherever the form is scrolled. dirty and busy: see Sheet.
export function Modal({ footer, error, ...sheet }) {
  return (
    <Sheet
      {...sheet}
      footer={
        footer && (
          <>
            {error && <div className="mb-3"><Notice tone="bad">{error}</Notice></div>}
            <div className="flex flex-wrap justify-end gap-2">{footer}</div>
          </>
        )
      }
    />
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="sub mt-1.5 block">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-bad">{error}</span>}
    </label>
  );
}

// Give it a visible label, or a name for screen readers.
export function Toggle({ checked, onChange, label, name, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label ? undefined : name}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink-900 disabled:opacity-50 md:min-h-[28px]"
    >
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-[160ms] ease-[ease] ${checked ? 'bg-lake-700' : 'bg-ink-400'}`}>
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-knob transition-transform duration-[160ms] ease-out ${checked ? 'translate-x-4' : ''}`} />
      </span>
      {label}
    </button>
  );
}

const noticeTones = {
  info: { box: 'bg-wash-100 text-ink-900', icon: 'info' },
  warn: { box: 'bg-warn-wash text-warn', icon: 'warning' },
  bad: { box: 'bg-bad-wash text-bad', icon: 'error' },
  ok: { box: 'bg-ok-wash text-ok', icon: 'check_circle' },
};
export function Notice({ tone = 'info', children }) {
  const t = noticeTones[tone] || noticeTones.info;
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-sm ${t.box}`}>
      <Icon name={t.icon} className="mt-px" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// Debounced value for search boxes.
export { default as useDebounced } from './useDebounced';
export { default as useDirty } from './useDirty';
export { KeepWhileClosing } from './Sheet';
export { useAsk } from './confirm';
export { toast } from './toast';
