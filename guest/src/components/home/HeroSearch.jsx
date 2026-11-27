import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MiniCalendar from '../common/MiniCalendar';

function formatShortDate(date) {
  if (!date) return null;
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

function toISODate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Date + stay-type search shown in the homepage hero. Navigates to
// /search/results with ?date=YYYY-MM-DD&types=day,night (or /search when
// nothing is picked).
export default function HeroSearch() {
  const navigate = useNavigate();
  const datePickerRef = useRef(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [stayTypes, setStayTypes] = useState({ day: false, night: false });
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    if (!showDatePicker) return undefined;
    const handleClickOutside = (e) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target)) setShowDatePicker(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDatePicker]);

  const handleSearch = () => {
    const types = Object.entries(stayTypes)
      .filter(([, value]) => value)
      .map(([key]) => key);

    if (!selectedDate && types.length === 0) {
      navigate('/search');
      return;
    }
    const params = new URLSearchParams();
    if (selectedDate) params.set('date', toISODate(selectedDate));
    if (types.length) params.set('types', types.join(','));
    navigate(`/search/results?${params.toString()}`);
  };

  const stayLabel =
    stayTypes.day && stayTypes.night
      ? 'Day & Night Stay'
      : stayTypes.day
        ? 'Day Stay'
        : stayTypes.night
          ? 'Night Stay'
          : 'Select stay type';

  const fieldLabel = 'font-label-sm text-[10px] md:text-[11px] text-on-surface-variant uppercase tracking-[0.16em] truncate';
  const fieldValue = 'font-bold text-[15px] md:text-[17px] text-on-surface truncate';

  return (
    <div className="relative z-10 flex w-full max-w-3xl flex-row items-center gap-1 rounded-[22px] bg-surface-bright p-2 text-left shadow-pill ring-1 ring-white/50 md:gap-2 md:rounded-full md:p-2.5">
      {/* DATE */}
      <div ref={datePickerRef} className="relative min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setShowDatePicker((v) => !v)}
          aria-expanded={showDatePicker}
          className="flex w-full items-center rounded-2xl px-3 py-2 text-left transition-colors hover:bg-surface-container-low md:rounded-full md:px-6 md:py-2.5"
        >
          <div className="flex min-w-0 flex-col">
            <span className={fieldLabel}>Select Date</span>
            <div className="mt-1 flex items-center gap-1.5 md:gap-2">
              <span className="material-symbols-outlined text-[18px] text-tertiary md:text-[20px]">calendar_today</span>
              <span className={fieldValue}>{selectedDate ? formatShortDate(selectedDate) : 'Add dates'}</span>
            </div>
          </div>
        </button>

        {showDatePicker && (
          <div className="absolute left-0 top-full z-20 mt-3 w-[min(320px,calc(100vw-2.5rem))] rounded-lg bg-surface-bright p-1.5 text-left shadow-pill ring-1 ring-outline-variant/60">
            <MiniCalendar
              selectedDate={selectedDate}
              onSelect={(date) => {
                setSelectedDate(date);
                setShowDatePicker(false);
              }}
            />
          </div>
        )}
      </div>

      {/* STAY TYPE (opens on hover, tap or keyboard focus) */}
      <div
        tabIndex={0}
        className="group relative flex min-w-0 flex-1 cursor-pointer items-center rounded-2xl px-3 py-2 text-left outline-none transition-colors before:absolute before:-left-1 before:top-1/4 before:hidden before:h-1/2 before:w-px before:bg-outline-variant hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary/40 md:rounded-full md:px-6 md:py-2.5 md:before:block"
      >
        <div className="flex w-full min-w-0 flex-col">
          <span className={fieldLabel}>Type of Stay</span>
          <div className="mt-1 flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1.5 md:gap-2">
              <span className="material-symbols-outlined text-[18px] text-tertiary md:text-[20px]">water</span>
              <span className={fieldValue}>{stayLabel}</span>
            </div>
            <span className="material-symbols-outlined hidden text-outline md:inline">expand_more</span>
          </div>
        </div>

        <div className="absolute left-0 top-full z-20 mt-3 hidden w-[min(280px,calc(100vw-2.5rem))] rounded-lg bg-surface-bright opacity-0 shadow-pill ring-1 ring-outline-variant/60 transition-opacity group-focus-within:block group-focus-within:opacity-100 group-hover:block group-hover:opacity-100 md:w-full">
          <div className="flex flex-col gap-1 p-2">
            {[
              ['day', 'Day Stay'],
              ['night', 'Night Stay'],
            ].map(([key, text]) => (
              <label key={key} className="flex cursor-pointer items-center gap-3 rounded-md p-3 hover:bg-surface-container-low">
                <input
                  className="h-5 w-5 rounded border-outline-variant accent-[#1F4E5A]"
                  type="checkbox"
                  checked={stayTypes[key]}
                  onChange={() => setStayTypes((prev) => ({ ...prev, [key]: !prev[key] }))}
                />
                <span className="font-body-md text-body-md text-on-surface">{text}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* SEARCH */}
      <button
        type="button"
        onClick={handleSearch}
        aria-label="Search"
        className="flex h-12 w-12 flex-shrink-0 items-center justify-center gap-2 rounded-full bg-accent font-body-md text-[15px] font-semibold text-on-tertiary shadow-soft transition-colors hover:bg-accent-hover md:h-14 md:w-auto md:px-8"
      >
        <span className="material-symbols-outlined text-[22px]">search</span>
        <span className="hidden md:inline">Search</span>
      </button>
    </div>
  );
}
