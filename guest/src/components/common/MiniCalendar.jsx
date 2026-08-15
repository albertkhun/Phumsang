import { useMemo, useState } from 'react';

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function buildCalendarGrid(year, month) {
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

// selectedDate / today are Date objects. onSelect receives a Date.
export default function MiniCalendar({ selectedDate, onSelect, className = '' }) {
  const today = new Date();
  const base = selectedDate || today;

  const [viewYear, setViewYear] = useState(base.getFullYear());
  const [viewMonth, setViewMonth] = useState(base.getMonth());

  const cells = useMemo(() => buildCalendarGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const isPastCell = (day) => {
    if (!day) return false;
    const cellDate = new Date(viewYear, viewMonth, day);
    const cmpToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return cellDate < cmpToday;
  };

  const isSelectedCell = (day) => {
    if (!day || !selectedDate) return false;
    return (
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === day
    );
  };

  const goPrevMonth = () => {
    setViewMonth((m) => (m === 0 ? 11 : m - 1));
    if (viewMonth === 0) setViewYear((y) => y - 1);
  };

  const goNextMonth = () => {
    setViewMonth((m) => (m === 11 ? 0 : m + 1));
    if (viewMonth === 11) setViewYear((y) => y + 1);
  };

  return (
    <div className={`bg-surface-container-low rounded-md p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          aria-label="Previous month"
          onClick={goPrevMonth}
          className="p-1 rounded-full hover:bg-surface-container-high text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined">chevron_left</span>
        </button>
        <span className="font-headline-md text-[16px] font-bold text-on-surface">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={goNextMonth}
          className="p-1 rounded-full hover:bg-surface-container-high text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined">chevron_right</span>
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-2">
        {WEEKDAYS.map((wd) => (
          <span key={wd} className="font-label-sm text-label-sm text-on-surface-variant">
            {wd}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {cells.map((day, idx) => {
          if (!day) return <span key={idx} />;
          const past = isPastCell(day);
          const isSelected = isSelectedCell(day);
          return (
            <button
              type="button"
              key={idx}
              disabled={past}
              onClick={() => onSelect(new Date(viewYear, viewMonth, day))}
              className={`h-9 w-9 mx-auto flex items-center justify-center rounded-full font-body-md text-body-md transition-colors ${
                isSelected
                  ? 'bg-primary text-on-primary font-semibold'
                  : past
                    ? 'text-outline-variant cursor-not-allowed'
                    : 'text-on-surface hover:bg-surface-container-high'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
