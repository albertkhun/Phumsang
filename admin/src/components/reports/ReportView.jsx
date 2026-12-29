import { useState } from 'react';
import { inr2, localDateStr as iso } from '../../utils/format';

// Renders report JSON from the backend: { summary: [...], sections: [{ key, title, columns, rows }] }.
// The same structure is exported to Excel/PDF on the server.

const SERIES = [
  { key: 'online', label: 'Online', color: '#D71A27' },
  { key: 'offline', label: 'Offline', color: '#9CA3AF' },
];

export const formatCell = (value, type) => {
  if (value === null || value === undefined || value === '') return '—';
  if (type === 'money') return inr2(value);
  if (type === 'number') return Number(value).toLocaleString('en-IN');
  if (type === 'date') return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  if (type === 'datetime') return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return String(value);
};

export function SummaryCards({ summary }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {summary.map((s) => (
        <div key={s.label} className="card p-4">
          <p className="text-xs font-medium text-ink-500 md:text-sm">{s.label}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-ink-900 md:text-2xl">{formatCell(s.value, s.type)}</p>
        </div>
      ))}
    </div>
  );
}

const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

// Stacked monthly bars: online + offline bookings. Hover a month for exact values.
export function MonthlyChart({ rows }) {
  const [hover, setHover] = useState(null);
  const W = 720;
  const H = 240;
  const pad = { top: 16, right: 12, bottom: 28, left: 34 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = Math.max(1, ...rows.map((r) => (r.online || 0) + (r.offline || 0)));
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * 4;
  const slot = innerW / rows.length;
  const barW = Math.min(36, Math.max(6, slot * 0.56));
  const y = (v) => pad.top + innerH - (v / top) * innerH;
  const labelEvery = rows.length > 12 ? Math.ceil(rows.length / 12) : 1;

  return (
    <div className="card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lg text-ink-900">Monthly bookings</h3>
        <div className="flex gap-4 text-xs text-ink-700" aria-label="Legend">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Online and offline bookings per month">
          {[0, 1, 2, 3, 4].map((i) => {
            const v = step * i;
            return (
              <g key={i}>
                <line x1={pad.left} x2={W - pad.right} y1={y(v)} y2={y(v)} stroke="#e5e7eb" strokeWidth="1" />
                <text x={pad.left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{v}</text>
              </g>
            );
          })}
          {rows.map((r, i) => {
            const x = pad.left + slot * i + (slot - barW) / 2;
            const online = r.online || 0;
            const offline = r.offline || 0;
            const gap = online && offline ? 2 : 0;
            const onlineTop = y(online);
            const offlineTop = y(online + offline);
            return (
              <g key={r.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={pad.left + slot * i} y={pad.top} width={slot} height={innerH} fill={hover === i ? '#f3f4f6' : 'transparent'} />
                {online > 0 && (
                  <path
                    d={roundedTop(x, onlineTop, barW, y(0) - onlineTop, offline ? 0 : 4)}
                    fill={SERIES[0].color}
                  />
                )}
                {offline > 0 && (
                  <path d={roundedTop(x, offlineTop, barW, y(online) - offlineTop - gap, 4)} fill={SERIES[1].color} />
                )}
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7280">{monthLabel(r.month)}</text>
                )}
              </g>
            );
          })}
          <line x1={pad.left} x2={W - pad.right} y1={y(0)} y2={y(0)} stroke="#d1d5db" strokeWidth="1" />
        </svg>
        {hover !== null && rows[hover] && (
          <div
            className="pointer-events-none absolute top-0 rounded-lg bg-white px-3 py-2 text-xs shadow-lift ring-1 ring-line"
            style={{ left: `${Math.min(80, ((pad.left + slot * hover + slot / 2) / W) * 100)}%` }}
          >
            <p className="font-semibold text-ink-900">{monthLabel(rows[hover].month)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-1.5 text-ink-700">
                <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
                {s.label}: {rows[hover][s.key] || 0}
              </p>
            ))}
            {'value' in rows[hover] && <p className="mt-0.5 text-ink-500">Value {inr2(rows[hover].value)}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

// Bar with only the top corners rounded (anchored to the baseline).
function roundedTop(x, yTop, w, h, r) {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${yTop + h} V${yTop + rr} Q${x},${yTop} ${x + rr},${yTop} H${x + w - rr} Q${x + w},${yTop} ${x + w},${yTop + rr} V${yTop + h} Z`;
}

export function ReportTable({ section, limit = 50 }) {
  const [all, setAll] = useState(false);
  const rows = all ? section.rows : section.rows.slice(0, limit);
  // Long lists arrive cut to their first rows; `total` is the real count and
  // the Excel/PDF export has them all.
  const total = section.total ?? section.rows.length;
  const cut = total > section.rows.length;
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-4 md:px-5">
        <h3 className="font-semibold text-lg text-ink-900">{section.title}</h3>
        <span className="text-xs text-ink-500">{total.toLocaleString('en-IN')} rows</span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-sand-100 text-ink-500">
            <tr>
              {section.columns.map((c) => (
                <th key={c.key} className={`whitespace-nowrap px-4 py-2.5 font-medium ${['money', 'number'].includes(c.type) ? 'text-right' : ''}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={section.columns.length} className="px-4 py-6 text-center text-ink-500">No data for this period.</td></tr>
            )}
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                {section.columns.map((c) => (
                  <td key={c.key} className={`whitespace-nowrap px-4 py-2 text-ink-700 ${['money', 'number'].includes(c.type) ? 'text-right tabular-nums' : ''}`}>
                    {formatCell(r[c.key], c.type)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cut && (all || section.rows.length <= limit) && (
        <p className="border-t border-line px-4 py-2.5 text-center text-xs text-ink-500">
          Showing the first {section.rows.length} of {total.toLocaleString('en-IN')}. Export to Excel or PDF for the full list.
        </p>
      )}
      {section.rows.length > limit && (
        <button className="w-full border-t border-line py-2.5 text-sm font-medium text-lake-700" onClick={() => setAll((a) => !a)}>
          {all ? 'Show fewer' : cut ? `Show first ${section.rows.length}` : `Show all ${section.rows.length}`}
        </button>
      )}
    </section>
  );
}

export const PRESETS = {
  month: () => { const d = new Date(); return { from: `${iso(d).slice(0, 8)}01`, to: iso(d) }; },
  quarter: () => { const d = new Date(); const f = new Date(d); f.setMonth(f.getMonth() - 2, 1); return { from: iso(f), to: iso(d) }; },
  year: () => { const d = new Date(); const f = new Date(d); f.setMonth(f.getMonth() - 11, 1); return { from: iso(f), to: iso(d) }; },
};
