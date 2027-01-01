import SlotDot from './SlotDot';

const PERIODS = [
  { key: 'day', label: 'Day' },
  { key: 'night', label: 'Night' },
];

// Day / night slot picker. Each option shows its half of the slot dot.
export function PeriodToggle({ value, onToggle, locked = {} }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {PERIODS.map((p) => {
        const on = value.includes(p.key);
        return (
          <button
            key={p.key}
            type="button"
            aria-pressed={on}
            disabled={locked[p.key]}
            onClick={() => onToggle(p.key)}
            className={`flex h-10 touch:h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              on ? 'border-lake-800 bg-lake-50 text-lake-800' : 'border-field bg-white text-ink-700 hover:bg-sand-50'
            }`}
          >
            <SlotDot
              day={p.key === 'day' && on ? 'booked' : 'available'}
              night={p.key === 'night' && on ? 'booked' : 'available'}
              label={`${p.label} slot`}
            />
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
