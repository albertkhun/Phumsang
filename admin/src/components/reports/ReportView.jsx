import { useEffect, useRef, useState } from 'react';
import { inr2, localDateStr as iso } from '../../utils/format';
import { Figures, Section } from '../ui';

// Renders report JSON from the backend: { summary: [...], sections: [{ key, title, columns, rows }] }.
// The same structure is exported to Excel/PDF on the server.

// Checked for colour-blind separation and 3:1 contrast on white.
const SERIES = [
  { key: 'online', label: 'Online', color: '#08795A' },
  { key: 'offline', label: 'Offline', color: '#C97B12' },
];

export const formatCell = (value, type) => {
  if (value === null || value === undefined || value === '') return '';
  if (type === 'money') return inr2(value);
  if (type === 'number') return Number(value).toLocaleString('en-IN');
  if (type === 'date') return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  if (type === 'datetime') return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return String(value);
};

export function Summary({ summary }) {
  return <Figures items={summary.map((s) => ({ label: s.label, value: formatCell(s.value, s.type) }))} />;
}

const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

// The element's width in px, so the chart draws at real size and its labels
// stay readable on a phone instead of shrinking with the picture.
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// Stacked monthly bars: online + offline bookings. Hover, tap or tab to a month
// for exact values (the monthly table below has them all).
export function MonthlyChart({ rows }) {
  const [active, setActive] = useState(null);
  const [ref, W] = useWidth();
  const H = 220;
  const pad = { top: 12, right: 0, bottom: 24, left: 30 };
  const innerW = Math.max(0, W - pad.left - pad.right);
  const innerH = H - pad.top - pad.bottom;
  const max = Math.max(1, ...rows.map((r) => (r.online || 0) + (r.offline || 0)));
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * 4;
  const slot = rows.length ? innerW / rows.length : 0;
  const barW = Math.min(24, Math.max(4, slot * 0.56));
  const y = (v) => pad.top + innerH - (v / top) * innerH;
  const labelEvery = Math.max(1, Math.ceil(48 / (slot || 48)));
  const shown = active !== null ? rows[active] : null;

  return (
    <Section
      title="Bookings per month"
      actions={
        <div className="flex gap-4 text-xs text-ink-700">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      }
    >
      <div ref={ref} className="relative mt-1" style={{ height: H }}>
        {W > 0 && (
          <svg width={W} height={H} className="block" role="group" aria-label="Online and offline bookings per month">
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <line x1={pad.left} x2={W} y1={y(step * i)} y2={y(step * i)} className={i ? 'stroke-line' : 'stroke-ink-400'} />
                <text x={pad.left - 8} y={y(step * i) + 4} textAnchor="end" className="fill-ink-500 text-[11px]">{step * i}</text>
              </g>
            ))}
            {rows.map((r, i) => {
              const x = pad.left + slot * i + (slot - barW) / 2;
              const online = r.online || 0;
              const offline = r.offline || 0;
              const gap = online && offline ? 2 : 0;
              return (
                <g
                  key={r.month}
                  tabIndex={0}
                  role="img"
                  aria-label={`${monthLabel(r.month)}: ${online} online, ${offline} offline`}
                  className="outline-none"
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                >
                  <rect x={pad.left + slot * i} y={pad.top} width={slot} height={innerH} className={active === i ? 'fill-wash-100' : 'fill-transparent'} />
                  {online > 0 && <path d={roundedTop(x, y(online), barW, y(0) - y(online), offline ? 0 : 3)} fill={SERIES[0].color} />}
                  {offline > 0 && <path d={roundedTop(x, y(online + offline), barW, y(online) - y(online + offline) - gap, 3)} fill={SERIES[1].color} />}
                  {i % labelEvery === 0 && (
                    <text x={x + barW / 2} y={H - 6} textAnchor="middle" className="fill-ink-500 text-[11px]">{monthLabel(r.month)}</text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {shown && (
          <div
            className="pointer-events-none absolute top-0 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-xs shadow-float"
            // Beside the bar, on whichever side has room.
            style={active < rows.length / 2 ? { left: pad.left + slot * (active + 1) + 6 } : { right: W - (pad.left + slot * active) + 6 }}
          >
            <p className="mb-1 text-ink-500">{monthLabel(shown.month)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-1.5 text-ink-700">
                <span className="h-0.5 w-3" style={{ background: s.color }} />
                <span className="font-semibold text-ink-900">{shown[s.key] || 0}</span> {s.label.toLowerCase()}
              </p>
            ))}
            {'value' in shown && <p className="mt-1 text-ink-700"><span className="font-semibold text-ink-900">{inr2(shown.value)}</span> booking value</p>}
          </div>
        )}
      </div>
    </Section>
  );
}

// Bar with only the top corners rounded (anchored to the baseline).
function roundedTop(x, yTop, w, h, r) {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${yTop + h} V${yTop + rr} Q${x},${yTop} ${x + rr},${yTop} H${x + w - rr} Q${x + w},${yTop} ${x + w},${yTop + rr} V${yTop + h} Z`;
}

const isNumber = (c) => ['money', 'number'].includes(c.type);

export function ReportTable({ section, limit = 50 }) {
  const [all, setAll] = useState(false);
  const rows = all ? section.rows : section.rows.slice(0, limit);
  // Long lists arrive cut to their first rows; `total` is the real count and
  // the Excel/PDF export has them all.
  const total = section.total ?? section.rows.length;
  const cut = total > section.rows.length;
  return (
    <Section flush title={section.title} actions={<span className="sub">{total.toLocaleString('en-IN')} row{total === 1 ? '' : 's'}</span>}>
      <div className="relative overflow-x-auto">
        <table className="rows w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              {section.columns.map((c) => (
                <th key={c.key} scope="col" className={`whitespace-nowrap px-3 py-2 text-xs font-medium text-ink-500 ${isNumber(c) ? 'text-right' : ''}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={section.columns.length} className="px-3 py-6 text-ink-500">Nothing in this period.</td></tr>
            )}
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line">
                {section.columns.map((c, n) => (
                  <td key={c.key} className={`whitespace-nowrap px-3 py-2 ${n === 0 ? 'text-ink-900' : 'text-ink-700'} ${isNumber(c) ? 'text-right' : ''}`}>
                    {c.key === 'month' ? monthLabel(r[c.key]) : formatCell(r[c.key], c.type)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cut && (all || section.rows.length <= limit) && (
        <p className="sub border-t border-line px-4 py-3 md:px-5">
          Showing the first {section.rows.length} of {total.toLocaleString('en-IN')}. Export to Excel or PDF for the full list.
        </p>
      )}
      {section.rows.length > limit && (
        <button type="button" className="row flex min-h-[44px] w-full items-center justify-center border-t border-line font-medium text-lake-700" onClick={() => setAll((a) => !a)}>
          {all ? 'Show fewer' : cut ? `Show first ${section.rows.length}` : `Show all ${section.rows.length}`}
        </button>
      )}
    </Section>
  );
}

export const PRESETS = {
  month: () => { const d = new Date(); return { from: `${iso(d).slice(0, 8)}01`, to: iso(d) }; },
  quarter: () => { const d = new Date(); const f = new Date(d); f.setMonth(f.getMonth() - 2, 1); return { from: iso(f), to: iso(d) }; },
  year: () => { const d = new Date(); const f = new Date(d); f.setMonth(f.getMonth() - 11, 1); return { from: iso(f), to: iso(d) }; },
};
