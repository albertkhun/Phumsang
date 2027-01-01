import { useMemo, useState } from 'react';
import Icon from '../../components/common/Icon';
import { localDateStr, todayLocal } from '../../utils/format';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MAX_MONTHS_AHEAD = 24;

// Month grid where the owner taps any number of upcoming dates.
// value: ['YYYY-MM-DD', ...]; onChange gets the new sorted list.
export default function DateMultiPicker({ value, onChange, max = 60 }) {
  const today = todayLocal();
  const [cursor, setCursor] = useState(() => {
    const first = [...value].sort()[0] || today;
    return { y: Number(first.slice(0, 4)), m: Number(first.slice(5, 7)) - 1 };
  });

  const selected = useMemo(() => new Set(value), [value]);
  const thisMonth = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 };
  const offset = (cursor.y - thisMonth.y) * 12 + (cursor.m - thisMonth.m);

  const first = new Date(cursor.y, cursor.m, 1);
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const move = (step) => {
    const d = new Date(cursor.y, cursor.m + step, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  const toggle = (iso) => {
    if (selected.has(iso)) return onChange(value.filter((x) => x !== iso));
    if (value.length >= max) return undefined;
    return onChange([...value, iso].sort());
  };

  const title = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="rounded-lg border border-line p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => move(-1)}
          disabled={offset <= 0}
          aria-label="Previous month"
          className="tap flex h-9 w-9 items-center justify-center rounded-lg text-ink-700 hover:bg-sand-100 disabled:opacity-30"
        >
          <Icon name="chevron_left" />
        </button>
        <p className="text-sm font-medium text-ink-900">{title}</p>
        <button
          type="button"
          onClick={() => move(1)}
          disabled={offset >= MAX_MONTHS_AHEAD}
          aria-label="Next month"
          className="tap flex h-9 w-9 items-center justify-center rounded-lg text-ink-700 hover:bg-sand-100 disabled:opacity-30"
        >
          <Icon name="chevron_right" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK.map((w, i) => (
          <span key={i} className="py-1 text-xs font-medium text-ink-500">
            {w}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`b${i}`} />;
          const iso = localDateStr(new Date(cursor.y, cursor.m, day));
          const past = iso < today;
          const on = selected.has(iso);
          return (
            <button
              key={iso}
              type="button"
              disabled={past}
              aria-pressed={on}
              onClick={() => toggle(iso)}
              className={`tap flex h-9 touch:h-11 items-center justify-center rounded-lg text-sm transition-colors disabled:cursor-not-allowed disabled:text-ink-300 ${
                on
                  ? 'bg-lake-800 font-semibold text-white'
                  : iso === today
                    ? 'border border-lake-800 text-lake-800 hover:bg-lake-50'
                    : 'text-ink-900 hover:bg-sand-100'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-500">
        <span>
          {value.length === 0 ? 'Tap the dates to include' : `${value.length} date${value.length > 1 ? 's' : ''} selected`}
          {value.length >= max && ` (maximum ${max})`}
        </span>
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="tap font-medium text-lake-800 hover:underline">
            Clear
          </button>
        )}
      </div>
    </div>
  );
}