import { useState } from 'react';
import { Link } from 'react-router-dom';
import useCalendarFlow from './useCalendarFlow';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const WEEKDAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const dotColor = {
  available: 'bg-lake-700',
  booked: 'bg-red-500',
  closed: 'bg-closed-500',
};

const statusLabelText = {
  available: 'Available',
  booked: 'Booked',
  closed: 'Blocked',
};

const formatSelectedDate = (dateStr) =>
  new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const formatRangeLabel = (dates) => {
  const start = new Date(`${dates[0]}T00:00:00`);
  const end = new Date(`${dates[dates.length - 1]}T00:00:00`);
  return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} \u2013 ${end.toLocaleDateString(
    'en-IN',
    { day: 'numeric', month: 'short', year: 'numeric' }
  )}`;
};

export default function Calendar() {
  const {
    homestays,
    homestayId,
    setHomestayId,
    rangeDates,
    slotsByDate,
    loading,
    calendarLoading,
    error,
    actionError,
    savingKey,
    goToPrevRange,
    goToNextRange,
    canGoPrev,
    applyStatus,
  } = useCalendarFlow();

  const [selectedDate, setSelectedDate] = useState(null);

  if (loading) return <Loader label="Loading calendar..." />;

  if (homestays.length === 0) {
    return (
      <div className="px-4 py-6 md:px-10 md:py-8">
        <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">Calendar</h1>
        <div className="mt-6">
          <EmptyState
            title="No homestay to manage yet"
            subtitle="Add a homestay first to start managing its availability calendar."
            action={
              <Link to="/homestays/new" className="btn-primary mt-4 inline-flex">
                Add New Homestay
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (error) return <p className="p-6 md:p-10 text-red-600">{error}</p>;

  const firstDate = new Date(`${rangeDates[0]}T00:00:00`);
  const leadingBlanks = firstDate.getDay();
  const paddedCells = [...Array.from({ length: leadingBlanks }, () => null), ...rangeDates];

  const selectedSlot = selectedDate ? slotsByDate[selectedDate] : null;

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">Calendar</h1>
          <p className="mt-1 text-sm text-ink-500">Manage manual availability. PhumdhiX bookings occupy dates automatically.</p>
        </div>

        {homestays.length > 1 && (
          <select
            value={homestayId || ''}
            onChange={(e) => {
              setSelectedDate(null);
              setHomestayId(e.target.value);
            }}
            className="rounded-full border border-ink-500/15 bg-white px-4 py-2.5 text-sm font-medium text-ink-900"
          >
            {homestays.map((h) => (
              <option key={h._id} value={h._id}>
                {h.title}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5 sm:px-6 sm:pt-6">
            <button
              type="button"
              onClick={goToPrevRange}
              disabled={!canGoPrev}
              className="px-2 text-xl text-ink-500 hover:text-ink-900 disabled:opacity-30"
              aria-label="Previous range"
            >
              &lsaquo;
            </button>
            <p className="font-display text-base font-bold text-ink-900 sm:text-lg">{formatRangeLabel(rangeDates)}</p>
            <button
              type="button"
              onClick={goToNextRange}
              className="px-2 text-xl text-ink-500 hover:text-ink-900"
              aria-label="Next range"
            >
              &rsaquo;
            </button>
          </div>

          <div className="mt-5 grid grid-cols-7 border-t border-l border-ink-500/10 text-center text-xs font-semibold uppercase tracking-wide text-ink-500 sm:mt-6">
            {WEEKDAY_LABELS.map((w) => (
              <div key={w} className="border-b border-r border-ink-500/10 py-2.5">
                {w}
              </div>
            ))}
          </div>

          <div className={`grid grid-cols-7 border-l border-ink-500/10 ${calendarLoading ? 'opacity-50' : ''}`}>
            {paddedCells.map((date, i) => {
              if (!date) return <div key={`blank-${i}`} className="min-h-[76px] border-b border-r border-ink-500/10 bg-sand-50/60 sm:min-h-[92px]" />;
              const d = new Date(`${date}T00:00:00`);
              const slot = slotsByDate[date];
              const day = slot?.day?.status || 'available';
              const night = slot?.night?.status || 'available';
              const isSelected = date === selectedDate;

              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`relative flex min-h-[76px] flex-col items-center gap-1.5 border-b border-r border-ink-500/10 py-2.5 transition sm:min-h-[92px] sm:py-3 ${
                    isSelected ? 'z-10 border-2 border-lake-700 bg-lake-50' : 'hover:bg-sand-50'
                  }`}
                >
                  <span className="text-sm font-semibold text-ink-900">{d.getDate()}</span>
                  <div className="flex gap-1">
                    <span className={`h-1.5 w-1.5 rounded-full ${dotColor[day]}`} />
                    <span className={`h-1.5 w-1.5 rounded-full ${dotColor[night]}`} />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-5 px-5 py-5 text-sm font-medium text-ink-700 sm:px-6">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-lake-700" /> Available
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Booked
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-closed-500" /> Blocked
            </span>
          </div>
        </div>

        {selectedDate && (
          <ManageDatePanel
            date={selectedDate}
            slot={selectedSlot}
            onClose={() => setSelectedDate(null)}
            saving={savingKey === selectedDate}
            error={actionError}
            onApply={(periods, status) => applyStatus(selectedDate, periods, status)}
          />
        )}
      </div>
    </div>
  );
}

function ManageDatePanel({ date, slot, onClose, saving, error, onApply }) {
  const [periods, setPeriods] = useState(['day', 'night']);

  const dayStatus = slot?.day?.status || 'available';
  const nightStatus = slot?.night?.status || 'available';
  const dayLocked = dayStatus === 'booked' && !slot?.day?.manuallyBooked;
  const nightLocked = nightStatus === 'booked' && !slot?.night?.manuallyBooked;

  const togglePeriod = (p) => {
    setPeriods((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const actionablePeriods = periods.filter((p) => (p === 'day' ? !dayLocked : !nightLocked));
  const canReopen = actionablePeriods.some((p) => (p === 'day' ? dayStatus !== 'available' : nightStatus !== 'available'));

  return (
    <aside className="card h-fit p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-ink-900">Manage Date</h2>
        <button type="button" onClick={onClose} className="text-ink-500 hover:text-ink-900" aria-label="Close">
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 rounded-xl bg-sand-100 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Selected Date</p>
        <p className="mt-1 font-display text-lg font-bold text-ink-900">{formatSelectedDate(date)}</p>
      </div>

      <div className="mt-4 flex items-center justify-between py-2">
        <span className="text-sm font-medium text-ink-900">Day</span>
        <span className="flex items-center gap-2 text-sm text-ink-700">
          <span className={`h-2 w-2 rounded-full ${dotColor[dayStatus]}`} />
          {dayLocked ? 'Booked (PhumdhiX)' : statusLabelText[dayStatus]}
        </span>
      </div>
      <div className="flex items-center justify-between border-t border-ink-500/10 py-2">
        <span className="text-sm font-medium text-ink-900">Night</span>
        <span className="flex items-center gap-2 text-sm text-ink-700">
          <span className={`h-2 w-2 rounded-full ${dotColor[nightStatus]}`} />
          {nightLocked ? 'Booked (PhumdhiX)' : statusLabelText[nightStatus]}
        </span>
      </div>

      {dayLocked && nightLocked ? (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">
          Both slots on this date are booked through PhumdhiX and are managed automatically - no action needed.
        </p>
      ) : (
        <>
          <p className="mb-2 mt-5 text-sm font-semibold text-ink-900">Apply to</p>
          <div className="flex gap-2">
            {[
              { key: 'day', label: 'Day', locked: dayLocked },
              { key: 'night', label: 'Night', locked: nightLocked },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={p.locked}
                onClick={() => togglePeriod(p.key)}
                className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  periods.includes(p.key)
                    ? 'border-lake-700 bg-lake-50 text-lake-800'
                    : 'border-ink-500/15 text-ink-700 hover:border-lake-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              disabled={saving || actionablePeriods.length === 0}
              onClick={() => onApply(actionablePeriods, 'booked')}
              className="btn-primary w-full disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Book Dates'}
            </button>
            <button
              type="button"
              disabled={saving || actionablePeriods.length === 0}
              onClick={() => onApply(actionablePeriods, 'closed')}
              className="w-full rounded-full border border-ink-500/10 bg-sand-100 py-3 text-sm font-semibold text-ink-900 transition hover:bg-sand-200 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Block Dates'}
            </button>
            {canReopen && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onApply(actionablePeriods, 'available')}
                className="text-sm font-medium text-lake-700 hover:underline"
              >
                Make Available
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

function CloseIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
    </svg>
  );
}