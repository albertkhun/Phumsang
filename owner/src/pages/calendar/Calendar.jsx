import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useCalendarFlow from './useCalendarFlow';
import EmptyState from '../../components/common/EmptyState';
import PhoneInput from '../../components/common/PhoneInput';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import SlotDot from '../../components/common/SlotDot';
import { PeriodToggle } from '../../components/common/PeriodToggle';
import { isValidLocalPhone, toApiPhone } from '../../utils/phone';
import { CHANNELS, inr, todayLocal } from '../../utils/format';
import { priceOn, hasDiscountOn } from '../../utils/pricing';
import { PageSkeleton } from '../../components/common/Skeleton';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const HALF = {
  available: 'bg-white',
  booked: 'bg-lake-500',
  closed: 'slot-closed',
};

const statusLabelText = {
  available: 'Open',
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
  return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;
};

const localToday = todayLocal;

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
    addOfflineBooking,
    clearActionError,
  } = useCalendarFlow();

  const [selectedDate, setSelectedDate] = useState(null);

  if (loading) return <div className="page"><PageSkeleton /></div>;

  if (homestays.length === 0) {
    return (
      <div className="page">
        <PageHeader title="Calendar" />
        <div className="mt-6">
          <EmptyState
            title="No homestay to manage yet"
            subtitle="Add a homestay first to manage its day and night slots"
            action={
              <Link to="/homestays/new" className="btn-primary">
                <Icon name="add" />
                Add homestay
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (error) return <p className="page text-sm text-red-600">{error}</p>;

  const firstDate = new Date(`${rangeDates[0]}T00:00:00`);
  const leadingBlanks = firstDate.getDay();
  const trailingBlanks = (7 - ((leadingBlanks + rangeDates.length) % 7)) % 7;
  const paddedCells = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...rangeDates,
    ...Array.from({ length: trailingBlanks }, () => null),
  ];
  const today = localToday();

  const selectedSlot = selectedDate ? slotsByDate[selectedDate] : null;

  let booked = 0;
  rangeDates.forEach((date) => {
    if (slotsByDate[date]?.day?.status === 'booked') booked += 1;
    if (slotsByDate[date]?.night?.status === 'booked') booked += 1;
  });

  return (
    <div className="page">
      <PageHeader
        title="Calendar"
        description="Add offline bookings and block slots. Phumsang bookings fill their slots on their own."
        actions={
          homestays.length > 1 && (
            <select
              value={homestayId || ''}
              onChange={(e) => {
                setSelectedDate(null);
                setHomestayId(e.target.value);
              }}
              aria-label="Homestay"
              className="input w-auto pr-8"
            >
              {homestays.map((h) => (
                <option key={h._id} value={h._id}>
                  {h.title}
                </option>
              ))}
            </select>
          )
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card overflow-hidden" aria-label="Availability">
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goToPrevRange}
                disabled={!canGoPrev}
                className="btn-ghost h-9 w-9 px-0"
                aria-label="Previous 30 days"
              >
                <Icon name="chevron_left" size={20} />
              </button>
              <button type="button" onClick={goToNextRange} className="btn-ghost h-9 w-9 px-0" aria-label="Next 30 days">
                <Icon name="chevron_right" size={20} />
              </button>
              <p className="ml-2 text-base font-medium text-ink-900">{formatRangeLabel(rangeDates)}</p>
            </div>
            <p className="meta hidden sm:block">
              {booked} of {rangeDates.length * 2} slots booked
            </p>
          </div>

          <div className="grid grid-cols-7 border-y border-line bg-sand-50">
            {WEEKDAY_LABELS.map((w) => (
              <div key={w} className="py-2 text-center text-xs text-ink-500">
                {w}
              </div>
            ))}
          </div>

          <div
            className={`grid grid-cols-7 gap-px bg-line transition-opacity ${calendarLoading ? 'opacity-50' : ''}`}
            aria-busy={calendarLoading}
          >
            {paddedCells.map((date, i) => {
              if (!date) return <div key={`blank-${i}`} className="h-20 bg-sand-50 sm:h-24" />;
              const d = new Date(`${date}T00:00:00`);
              const slot = slotsByDate[date];
              const day = slot?.day?.status || 'available';
              const night = slot?.night?.status || 'available';
              const isSelected = date === selectedDate;
              const isToday = date === today;

              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  aria-pressed={isSelected}
                  aria-label={`${formatSelectedDate(date)}: day ${statusLabelText[day].toLowerCase()}, night ${statusLabelText[night].toLowerCase()}`}
                  className={`relative flex h-20 flex-col justify-between p-1.5 text-left transition-colors sm:h-24 sm:p-2 ${
                    isSelected ? 'z-10 bg-lake-50 ring-2 ring-inset ring-lake-800' : 'bg-white hover:bg-sand-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-sm ${
                        isToday ? 'bg-lake-800 font-medium text-white' : 'text-ink-900'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    {d.getDate() === 1 && (
                      <span className="hidden text-xs text-ink-500 sm:inline">
                        {d.toLocaleDateString('en-IN', { month: 'short' })}
                      </span>
                    )}
                  </span>
                  <span className="flex h-5 overflow-hidden rounded border border-line sm:h-6" aria-hidden="true">
                    <span className={`flex-1 border-r border-line ${HALF[day]}`} />
                    <span className={`flex-1 ${HALF[night]}`} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-xs text-ink-500 md:px-5">
            <span className="flex items-center gap-1.5">
              <SlotDot day="booked" night="available" label="Day booked" />
              Left half is the day slot, right half the night
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-lake-500" /> Booked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="slot-closed h-3 w-3 rounded-sm border border-line" /> Blocked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-ink-300 bg-white" /> Open
            </span>
          </div>
        </section>

        {selectedDate ? (
          <ManageDatePanel
            key={`${homestayId}-${selectedDate}`}
            date={selectedDate}
            slot={selectedSlot}
            homestay={homestays.find((h) => h._id === homestayId)}
            onClose={() => {
              clearActionError();
              setSelectedDate(null);
            }}
            saving={savingKey === selectedDate}
            error={actionError}
            onApply={(periods, status) => applyStatus(selectedDate, periods, status)}
            onAddOffline={(periods, details) => addOfflineBooking(selectedDate, periods, details)}
            clearError={clearActionError}
          />
        ) : (
          <aside className="hidden h-fit rounded-xl border border-dashed border-ink-300 p-6 text-sm text-ink-500 xl:block">
            Select a date to add an offline booking, block its slots or open them again.
          </aside>
        )}
      </div>
    </div>
  );
}

function ManageDatePanel({ date, slot, homestay, onClose, saving, error, onApply, onAddOffline, clearError }) {
  const [periods, setPeriods] = useState(['day', 'night']);
  const [mode, setMode] = useState('actions'); // 'actions' | 'offline'
  const [savedBooking, setSavedBooking] = useState(null);
  const panelRef = useRef(null);

  // Below xl the panel sits under the calendar, so bring it into view.
  useEffect(() => {
    if (window.innerWidth < 1280) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const dayStatus = slot?.day?.status || 'available';
  const nightStatus = slot?.night?.status || 'available';
  const dayLocked = dayStatus === 'booked' && !slot?.day?.manuallyBooked;
  const nightLocked = nightStatus === 'booked' && !slot?.night?.manuallyBooked;

  const togglePeriod = (p) => {
    setPeriods((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const statusOf = (p) => (p === 'day' ? dayStatus : nightStatus);
  const actionablePeriods = periods.filter((p) => (p === 'day' ? !dayLocked : !nightLocked));
  const canReopen = actionablePeriods.some((p) => statusOf(p) !== 'available');
  // Periods that can take a new offline booking (must be open).
  const bookablePeriods = actionablePeriods.filter((p) => statusOf(p) === 'available');
  // Selected periods held by an offline booking (reopening cancels it).
  const offlineHeld = actionablePeriods.filter((p) => slot?.[p]?.status === 'booked' && slot?.[p]?.booking);

  const periodLabel = (p, status, locked) => {
    if (locked) return 'Booked on Phumsang';
    if (status === 'booked') return slot?.[p]?.booking ? 'Booked offline' : 'Booked manually';
    return statusLabelText[status];
  };

  const reopen = () => {
    if (
      offlineHeld.length > 0 &&
      !window.confirm('This will cancel the offline booking on this date (all of its dates). Continue?')
    ) {
      return;
    }
    onApply(actionablePeriods, 'available');
  };

  const bookingRefs = [slot?.day?.booking, slot?.night?.booking].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);

  return (
    <aside ref={panelRef} className="card h-fit scroll-mt-20 animate-rise p-5 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-ink-500">{mode === 'offline' ? 'Add offline booking' : 'Manage date'}</p>
          <h2 className="mt-1 text-lg font-medium leading-6 text-ink-900">{formatSelectedDate(date)}</h2>
        </div>
        <button type="button" onClick={onClose} className="btn-ghost -mr-2 -mt-1 h-9 w-9 px-0" aria-label="Close">
          <Icon name="close" />
        </button>
      </div>

      {savedBooking && mode === 'actions' && (
        <p className="mt-4 rounded-lg bg-lake-50 px-3 py-2 text-sm text-lake-800">
          Offline booking <span className="font-mono">{savedBooking.bookingId}</span> saved for {savedBooking.guest?.fullName}.
          It now appears in your bookings.
        </p>
      )}

      {mode === 'offline' ? (
        <OfflineBookingForm
          date={date}
          periods={bookablePeriods}
          homestay={homestay}
          saving={saving}
          error={error}
          onCancel={() => {
            clearError();
            setMode('actions');
          }}
          onSubmit={async (details) => {
            const booking = await onAddOffline(bookablePeriods, details);
            if (booking) {
              setSavedBooking(booking);
              setMode('actions');
            }
          }}
        />
      ) : (
        <>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            {[
              { key: 'day', label: 'Day', status: dayStatus, locked: dayLocked },
              { key: 'night', label: 'Night', status: nightStatus, locked: nightLocked },
            ].map((p) => (
              <div key={p.key} className="flex h-11 items-center justify-between">
                <dt className="flex items-center gap-2 text-sm text-ink-900">
                  <SlotDot
                    day={p.key === 'day' ? p.status : 'available'}
                    night={p.key === 'night' ? p.status : 'available'}
                    label={`${p.label} slot`}
                  />
                  {p.label}
                </dt>
                <dd className="text-sm text-ink-700">{periodLabel(p.key, p.status, p.locked)}</dd>
              </div>
            ))}
          </dl>

          {bookingRefs.map((bookingRef) => (
            <Link key={bookingRef} to={`/bookings/${bookingRef}`} className="link mt-3 inline-flex items-center gap-1 text-sm">
              View booking
              <Icon name="arrow_forward" size={16} />
            </Link>
          ))}

          {dayLocked && nightLocked ? (
            <p className="mt-4 rounded-lg bg-sand-100 px-3 py-2 text-sm text-ink-700">
              Both slots are booked through Phumsang and managed automatically.
            </p>
          ) : (
            <>
              <p className="field-label mt-5">Apply to</p>
              <PeriodToggle value={periods} onToggle={togglePeriod} locked={{ day: dayLocked, night: nightLocked }} />

              {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={saving || bookablePeriods.length === 0}
                  onClick={() => {
                    clearError();
                    setSavedBooking(null);
                    setMode('offline');
                  }}
                  className="btn-primary w-full"
                >
                  Add offline booking
                </button>
                <button
                  type="button"
                  disabled={saving || actionablePeriods.length === 0}
                  onClick={() => onApply(actionablePeriods, 'closed')}
                  className="btn-secondary w-full"
                >
                  {saving ? 'Saving' : 'Block slots'}
                </button>
                {canReopen && (
                  <button type="button" disabled={saving} onClick={reopen} className="btn-ghost w-full text-lake-800">
                    {offlineHeld.length > 0 ? 'Cancel offline booking and make available' : 'Make available'}
                  </button>
                )}
              </div>
              <p className="mt-4 text-xs leading-5 text-ink-500">
                Took a booking by phone, WhatsApp or walk-in? Add it here so the slot is blocked and Phumsang has the details.
              </p>
            </>
          )}
        </>
      )}
    </aside>
  );
}

// Customer + payment details for a booking taken outside Phumsang. All optional.
function OfflineBookingForm({ date, periods, homestay, saving, error, onCancel, onSubmit }) {
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [guestCount, setGuestCount] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [totalTouched, setTotalTouched] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [channel, setChannel] = useState('');
  const [formError, setFormError] = useState('');

  // Suggested total from the per-person prices for this date (discounts
  // included), until the owner edits it.
  const suggestedTotal = homestay
    ? periods.reduce((sum, p) => sum + priceOn(homestay, date, p) * (Number(guestCount) || 0), 0)
    : 0;
  const discountApplied = !!homestay && hasDiscountOn(homestay, date, periods);
  const total = totalTouched ? totalAmount : String(suggestedTotal || '');
  const remaining = Math.max((Number(total) || 0) - (Number(advanceAmount) || 0), 0);

  const submit = (e) => {
    e.preventDefault();
    const guests = guestCount === '' ? null : Number(guestCount);
    const advance = Number(advanceAmount) || 0;
    if (phone && !isValidLocalPhone(phone)) return setFormError('Enter a valid 10-digit mobile number, or leave it empty.');
    if (guests !== null && (!Number.isInteger(guests) || guests < 1)) return setFormError('Number of guests must be at least 1.');
    if (homestay?.maxGuests && guests > homestay.maxGuests) {
      return setFormError(`This homestay allows at most ${homestay.maxGuests} guests.`);
    }
    if (Number(total) < 0 || advance < 0) return setFormError('Amounts must be 0 or more.');
    if (total !== '' && advance > Number(total)) return setFormError('Advance cannot be more than the total.');
    setFormError('');
    return onSubmit({
      guestName: guestName.trim(),
      contactPhone: phone ? toApiPhone(phone) : '',
      guestCount: guests,
      totalAmount: total === '' ? null : Number(total),
      advanceAmount: advance,
      channel,
    });
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
      <p className="flex items-center gap-2 text-sm text-ink-700">
        <SlotDot
          day={periods.includes('day') ? 'booked' : 'available'}
          night={periods.includes('night') ? 'booked' : 'available'}
        />
        Booking the <span className="capitalize text-ink-900">{periods.join(' and ')}</span> slot{periods.length > 1 ? 's' : ''}
      </p>
      <p className="text-xs leading-5 text-ink-500">Everything below is optional. Fill in what you have.</p>
      <div>
        <label className="field-label" htmlFor="offline-name">Customer name</label>
        <input id="offline-name" className="input" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
      </div>
      <div>
        <label className="field-label" htmlFor="offline-phone">Customer phone</label>
        <PhoneInput id="offline-phone" value={phone} onChange={setPhone} />
      </div>
      <div>
        <label className="field-label" htmlFor="offline-channel">Booking received via</label>
        <select id="offline-channel" className="input" value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="">Not specified</option>
          {CHANNELS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="offline-guests">Number of guests</label>
        <input
          id="offline-guests"
          className="input"
          type="number"
          min="1"
          max={homestay?.maxGuests || undefined}
          inputMode="numeric"
          value={guestCount}
          onChange={(e) => setGuestCount(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="offline-total">Total (₹)</label>
          <input
            id="offline-total"
            className="input"
            type="number"
            min="0"
            inputMode="decimal"
            value={total}
            onChange={(e) => {
              setTotalTouched(true);
              setTotalAmount(e.target.value);
            }}
          />
          {!totalTouched && discountApplied && suggestedTotal > 0 && (
            <p className="mt-1.5 text-xs text-ink-500">Includes your discount for this date.</p>
          )}
        </div>
        <div>
          <label className="field-label" htmlFor="offline-advance">Advance received (₹)</label>
          <input
            id="offline-advance"
            className="input"
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="0"
            value={advanceAmount}
            onChange={(e) => setAdvanceAmount(e.target.value)}
          />
        </div>
      </div>
      <div className="flex items-center justify-between rounded-lg bg-sand-100 px-4 py-3">
        <span className="text-sm text-ink-700">To collect from guest</span>
        <span className="text-base font-medium text-ink-900">{inr(remaining)}</span>
      </div>

      {(formError || error) && <p className="text-sm text-red-600">{formError || error}</p>}

      <div className="flex flex-col gap-2">
        <button type="submit" disabled={saving || periods.length === 0} className="btn-primary w-full">
          {saving ? 'Saving' : 'Save offline booking'}
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost w-full">
          Back
        </button>
      </div>
    </form>
  );
}