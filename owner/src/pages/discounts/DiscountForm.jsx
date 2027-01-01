import { useEffect, useState } from 'react';
import { createDiscount, updateDiscount } from '../../api/ownerApi';
import Icon from '../../components/common/Icon';
import SlotDot from '../../components/common/SlotDot';
import { inr, todayLocal } from '../../utils/format';
import DateMultiPicker from './DateMultiPicker';
import { SCHEDULE_OPTIONS, WEEKDAYS, percentOff } from './scheduleText';

const WEEKDAY_PRESETS = [
  { label: 'Mon–Fri', days: [1, 2, 3, 4, 5] },
  { label: 'Sat–Sun', days: [6, 0] },
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
];

const sameDays = (a, b) => a.length === b.length && a.every((d) => b.includes(d));

// Create or edit one discount. Day and Night prices and the kitchen use
// charge are separate and any can be left blank (no discount for it). The
// kitchen charge may be ₹0 (free kitchen use).
export default function DiscountForm({ homestay, discount, onClose, onSaved }) {
  const editing = !!discount;
  const today = todayLocal();

  const [name, setName] = useState(discount?.name || '');
  const [dayPrice, setDayPrice] = useState(discount?.dayPrice != null ? String(discount.dayPrice) : '');
  const [nightPrice, setNightPrice] = useState(discount?.nightPrice != null ? String(discount.nightPrice) : '');
  const [kitchenPrice, setKitchenPrice] = useState(discount?.kitchenPrice != null ? String(discount.kitchenPrice) : '');
  const hasKitchen = Number(homestay.kitchenCharge) > 0;
  const [scheduleType, setScheduleType] = useState(discount?.scheduleType || 'dates');
  const [dates, setDates] = useState(discount?.dates || []);
  const [startDate, setStartDate] = useState(discount?.startDate || '');
  const [endDate, setEndDate] = useState(discount?.endDate || '');
  const [weekdays, setWeekdays] = useState(discount?.weekdays || [1, 2, 3, 4, 5]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Escape closes the dialog; the page behind does not scroll meanwhile.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, saving]);

  const toggleWeekday = (v) => setWeekdays((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));

  const validate = () => {
    const slots = [
      ['Day', dayPrice, homestay.dayPrice],
      ['Night', nightPrice, homestay.nightPrice],
    ];
    if (dayPrice.trim() === '' && nightPrice.trim() === '' && kitchenPrice.trim() === '') {
      return 'Enter a discounted Day price, Night price or kitchen use charge.';
    }
    for (const [label, value, normal] of slots) {
      if (value.trim() === '') continue;
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return `${label} discount price must be more than ₹0.`;
      if (n >= Number(normal)) return `${label} discount price must be less than your normal ${label.toLowerCase()} price of ${inr(normal)}.`;
    }
    if (kitchenPrice.trim() !== '') {
      const n = Number(kitchenPrice);
      if (!hasKitchen) return 'Set a kitchen use charge for this homestay before adding a kitchen discount.';
      if (!Number.isFinite(n) || n < 0) return 'Kitchen use discount price must be ₹0 or more.';
      if (n >= Number(homestay.kitchenCharge)) return `Kitchen use discount price must be less than your normal kitchen use charge of ${inr(homestay.kitchenCharge)}.`;
    }
    if (scheduleType === 'dates' && dates.length === 0) return 'Select at least one date.';
    if (scheduleType === 'range') {
      if (!startDate || !endDate) return 'Choose a start date and an end date.';
      if (endDate < startDate) return 'The end date must be on or after the start date.';
      if (endDate < today) return 'The date range is in the past.';
    }
    if (scheduleType === 'weekly' && weekdays.length === 0) return 'Select at least one weekday.';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);

    const payload = {
      name: name.trim(),
      dayPrice: dayPrice.trim() === '' ? null : Number(dayPrice),
      nightPrice: nightPrice.trim() === '' ? null : Number(nightPrice),
      kitchenPrice: kitchenPrice.trim() === '' ? null : Number(kitchenPrice),
      scheduleType,
      ...(scheduleType === 'dates' ? { dates } : {}),
      ...(scheduleType === 'range' ? { startDate, endDate } : {}),
      ...(scheduleType === 'weekly' ? { weekdays } : {}),
    };

    setError('');
    setSaving(true);
    try {
      const res = editing
        ? await updateDiscount(homestay._id, discount._id, payload)
        : await createDiscount(homestay._id, payload);
      onSaved(res.data, editing);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const priceField = ({ label, period, value, setValue, normal }) => {
    const off = value.trim() !== '' ? percentOff(normal, Number(value)) : 0;
    return (
      <label className="block">
        <span className="field-label flex items-center gap-1.5">
          <SlotDot day={period === 'day' ? 'booked' : 'available'} night={period === 'night' ? 'booked' : 'available'} label={`${label} slot`} />
          {label} price
        </span>
        <span className="relative block">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500">₹</span>
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="any"
            className="input pl-7"
            placeholder={`Less than ${normal}`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </span>
        <span className="mt-1 block text-xs text-ink-500">
          Normal price {inr(normal)} per person
          {off > 0 && <span className="ml-1.5 font-semibold text-green-700">· {off}% off</span>}
        </span>
      </label>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={editing ? 'Edit discount' : 'New discount'}>
      <div className="absolute inset-0 animate-fade bg-ink-900/40" onClick={() => !saving && onClose()} />

      <form
        onSubmit={submit}
        noValidate
        className="relative flex max-h-[92vh] w-full animate-rise flex-col overflow-hidden rounded-t-2xl bg-white shadow-lift sm:max-w-xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-medium text-ink-900">{editing ? 'Edit discount' : 'New discount'}</h2>
            <p className="mt-0.5 truncate text-xs text-ink-500">{homestay.title}</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="btn-ghost -mr-2 h-9 px-2" aria-label="Close">
            <Icon name="close" />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <label className="block">
            <span className="field-label">
              Name <span className="font-normal text-ink-500">(optional, only you see this)</span>
            </span>
            <input
              className="input"
              maxLength={80}
              placeholder="e.g. Winter offer"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <section>
            <p className="text-sm font-semibold text-ink-900">Discounted prices</p>
            <p className="mb-3 mt-0.5 text-xs text-ink-500">Day and Night are per person. Leave a price blank to keep its normal price.</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {priceField({ label: 'Day', period: 'day', value: dayPrice, setValue: setDayPrice, normal: homestay.dayPrice })}
              {priceField({ label: 'Night', period: 'night', value: nightPrice, setValue: setNightPrice, normal: homestay.nightPrice })}
            </div>
            {(hasKitchen || kitchenPrice !== '') && (
              <label className="mt-4 block sm:max-w-[calc(50%-0.5rem)]">
                <span className="field-label">Kitchen use charge</span>
                <span className="relative block">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500">₹</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    className="input pl-7"
                    placeholder={`Less than ${homestay.kitchenCharge || 0}`}
                    value={kitchenPrice}
                    onChange={(e) => setKitchenPrice(e.target.value)}
                  />
                </span>
                <span className="mt-1 block text-xs text-ink-500">
                  Normal charge {inr(homestay.kitchenCharge)}, paid at the homestay. Enter 0 for free kitchen use.
                  {kitchenPrice.trim() !== '' && Number(kitchenPrice) === 0 && <span className="ml-1.5 font-semibold text-green-700">· Free</span>}
                  {Number(kitchenPrice) > 0 && percentOff(homestay.kitchenCharge, Number(kitchenPrice)) > 0 && (
                    <span className="ml-1.5 font-semibold text-green-700">· {percentOff(homestay.kitchenCharge, Number(kitchenPrice))}% off</span>
                  )}
                </span>
              </label>
            )}
          </section>

          <section>
            <p className="text-sm font-semibold text-ink-900">When does it apply?</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SCHEDULE_OPTIONS.map((o) => {
                const on = scheduleType === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setScheduleType(o.value)}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                      on ? 'border-lake-800 bg-lake-50' : 'border-field bg-white hover:bg-sand-50'
                    }`}
                  >
                    <Icon name={o.icon} className={on ? 'text-lake-800' : 'text-ink-500'} />
                    <span className="min-w-0">
                      <span className={`block text-sm font-medium ${on ? 'text-lake-800' : 'text-ink-900'}`}>{o.label}</span>
                      <span className="mt-0.5 block text-xs text-ink-500">{o.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              {scheduleType === 'dates' && <DateMultiPicker value={dates} onChange={setDates} />}

              {scheduleType === 'range' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="field-label">Start date</span>
                    <input
                      type="date"
                      className="input"
                      min={today}
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (endDate && e.target.value && endDate < e.target.value) setEndDate(e.target.value);
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="field-label">End date</span>
                    <input
                      type="date"
                      className="input"
                      min={startDate || today}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </label>
                </div>
              )}

              {scheduleType === 'weekly' && (
                <div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEKDAYS.map((w) => {
                      const on = weekdays.includes(w.value);
                      return (
                        <button
                          key={w.value}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleWeekday(w.value)}
                          className={`flex h-11 items-center justify-center rounded-lg border text-sm font-medium transition-colors ${
                            on ? 'border-lake-800 bg-lake-800 text-white' : 'border-field bg-white text-ink-700 hover:bg-sand-50'
                          }`}
                        >
                          {w.short}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 touch:gap-y-5">
                    {WEEKDAY_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setWeekdays(p.days)}
                        className={`tap rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          sameDays(weekdays, p.days) ? 'border-lake-800 bg-lake-50 text-lake-800' : 'border-field text-ink-700 hover:bg-sand-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-ink-500">Repeats every week until you turn it off or remove it.</p>
                </div>
              )}

              {scheduleType === 'always' && (
                <p className="rounded-lg bg-sand-100 px-3 py-2.5 text-sm text-ink-700">
                  The discount applies every day until you turn it off or remove it.
                </p>
              )}
            </div>
          </section>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-line bg-sand-50 px-5 py-4 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:flex-row sm:justify-end sm:pb-4">
          <button type="button" onClick={onClose} disabled={saving} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving' : editing ? 'Save changes' : 'Create discount'}
          </button>
        </footer>
      </form>
    </div>
  );
}