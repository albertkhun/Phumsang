import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyHomestays, createOfflineBooking } from '../../api/ownerApi';
import PhoneInput from '../../components/common/PhoneInput';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { PeriodToggle } from '../../components/common/PeriodToggle';
import { isValidLocalPhone, toApiPhone } from '../../utils/phone';
import { inr, CHANNELS, todayLocal } from '../../utils/format';
import { formatDate } from './bookingDisplay';
import { priceOn, hasDiscountOn } from '../../utils/pricing';
import { PageSkeleton } from '../../components/common/Skeleton';

// Add manual booking: phone / WhatsApp / walk-in / Instagram bookings.
// Saved as an offline booking; the selected slots are blocked automatically.
// Only the homestay, date and slots are needed.
export default function NewBooking() {
  const [homestays, setHomestays] = useState(null);
  const [homestayId, setHomestayId] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [periods, setPeriods] = useState(['night']);
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [channel, setChannel] = useState('');
  const [guestCount, setGuestCount] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [totalTouched, setTotalTouched] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    getMyHomestays()
      .then((res) => {
        setHomestays(res.data || []);
        if (res.data && res.data[0]) setHomestayId(res.data[0]._id);
      })
      .catch((err) => setError(err.message));
  }, []);

  const homestay = useMemo(() => (homestays || []).find((h) => h._id === homestayId), [homestays, homestayId]);
  // Per-person prices for the chosen date, with any discount applied.
  const suggested = homestay
    ? periods.reduce((sum, p) => sum + priceOn(homestay, date, p) * (Number(guestCount) || 0), 0)
    : 0;
  const discountApplied = !!homestay && hasDiscountOn(homestay, date, periods);
  const total = totalTouched ? totalAmount : String(suggested || '');
  const remaining = Math.max((Number(total) || 0) - (Number(advanceAmount) || 0), 0);

  const togglePeriod = (p) => setPeriods((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p].sort()));

  const reset = () => {
    setSaved(null);
    setGuestName('');
    setPhone('');
    setChannel('');
    setGuestCount('');
    setAdvanceAmount('');
    setTotalTouched(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    const guests = guestCount === '' ? null : Number(guestCount);
    const advance = Number(advanceAmount) || 0;
    if (!homestayId) return setError('Select a homestay.');
    if (!date) return setError('Choose the date.');
    if (periods.length === 0) return setError('Choose day, night or both.');
    if (phone && !isValidLocalPhone(phone)) return setError('Enter a valid 10-digit mobile number, or leave it empty.');
    if (guests !== null && (!Number.isInteger(guests) || guests < 1)) return setError('Number of guests must be at least 1.');
    if (homestay?.maxGuests && guests > homestay.maxGuests) return setError(`This homestay allows at most ${homestay.maxGuests} guests.`);
    if (Number(total) < 0 || advance < 0) return setError('Amounts must be 0 or more.');
    if (total !== '' && advance > Number(total)) return setError('Advance cannot be more than the booking amount.');

    setError('');
    setSaving(true);
    try {
      const res = await createOfflineBooking(homestayId, {
        slots: periods.map((period) => ({ date, period })),
        guestName: guestName.trim(),
        contactPhone: phone ? toApiPhone(phone) : '',
        guestCount: guests,
        totalAmount: total === '' ? null : Number(total),
        advanceAmount: advance,
        channel,
      });
      setSaved(res.data.booking);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!homestays && !error) return <div className="page"><PageSkeleton /></div>;
  if (homestays && homestays.length === 0) {
    return (
      <div className="page">
        <EmptyState
          title="Add your homestay first"
          subtitle="Manual bookings are recorded against one of your homestays"
          action={
            <Link to="/homestays/new" className="btn-primary">
              <Icon name="add" />
              Add homestay
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        title="Add manual booking"
        description="For bookings you take by phone, WhatsApp, walk-in or Instagram. Only the date and slots are needed; add the rest if you have it."
      />

      {saved ? (
        <div className="card mt-6 max-w-xl p-5 md:p-6">
          <p className="flex items-center gap-2 text-base font-medium text-ink-900">
            <Icon name="check_circle" className="text-lake-800" />
            Booking saved
          </p>
          <p className="mt-2 text-sm text-ink-700">
            <span className="font-mono text-ink-900">{saved.bookingId}</span> for {saved.guest?.fullName} ·{' '}
            {saved.slots.map((s) => `${formatDate(s.date)} ${s.period}`).join(', ')}
          </p>
          <p className="mt-1 text-sm text-ink-500">{saved.totalAmount > 0 ? `Collect ${inr(Math.max(saved.totalAmount - saved.advanceAmount, 0))} at the homestay` : 'No amount recorded'}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={reset}>
              Add another booking
            </button>
            <Link className="btn-secondary" to={`/bookings/${saved._id}`}>
              View booking
            </Link>
            <Link className="btn-secondary" to="/calendar">
              Open calendar
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="card mt-6 max-w-3xl p-5 md:p-6" noValidate>
          <fieldset>
            <legend className="text-base font-medium text-ink-900">Stay</legend>
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
              {homestays.length > 1 && (
                <div className="md:col-span-2">
                  <label className="field-label" htmlFor="nb-homestay">Homestay</label>
                  <select id="nb-homestay" className="input" value={homestayId} onChange={(e) => setHomestayId(e.target.value)}>
                    {homestays.map((h) => (
                      <option key={h._id} value={h._id}>
                        {h.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="field-label" htmlFor="nb-date">Date</label>
                <input id="nb-date" type="date" className="input" min={todayLocal()} value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <span className="field-label">Slots</span>
                <PeriodToggle value={periods} onToggle={togglePeriod} />
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-6 border-t border-line pt-6">
            <legend className="sr-only">Guest</legend>
            <p className="text-base font-medium text-ink-900">Guest</p>
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="nb-name">Guest name</label>
                <input id="nb-name" className="input" value={guestName} onChange={(e) => setGuestName(e.target.value)} autoComplete="off" />
              </div>
              <div>
                <label className="field-label" htmlFor="nb-phone">Guest phone</label>
                <PhoneInput id="nb-phone" value={phone} onChange={setPhone} />
              </div>
              <div>
                <label className="field-label" htmlFor="nb-channel">Booking received via</label>
                <select id="nb-channel" className="input" value={channel} onChange={(e) => setChannel(e.target.value)}>
                  <option value="">Not specified</option>
                  {CHANNELS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="nb-guests">Number of guests</label>
                <input
                  id="nb-guests"
                  type="number"
                  min="1"
                  max={homestay?.maxGuests || undefined}
                  className="input"
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                />
                {homestay?.maxGuests && <p className="mt-2 text-xs text-ink-500">Up to {homestay.maxGuests} guests</p>}
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-6 border-t border-line pt-6">
            <legend className="sr-only">Payment</legend>
            <p className="text-base font-medium text-ink-900">Payment</p>
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="nb-total">Booking amount (₹)</label>
                <input
                  id="nb-total"
                  type="number"
                  min="0"
                  className="input"
                  value={total}
                  onChange={(e) => {
                    setTotalTouched(true);
                    setTotalAmount(e.target.value);
                  }}
                />
                {!totalTouched && suggested > 0 && (
                  <p className="mt-2 text-xs text-ink-500">
                    {discountApplied
                      ? 'From your per-person prices, with your discount for this date. Edit it if you agreed a different amount.'
                      : 'From your per-person prices. Edit it if you agreed a different amount.'}
                  </p>
                )}
              </div>
              <div>
                <label className="field-label" htmlFor="nb-advance">Advance received (₹)</label>
                <input id="nb-advance" type="number" min="0" className="input" placeholder="0" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value)} />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-lg bg-sand-100 px-4 py-3">
              <span className="text-sm text-ink-700">To collect from guest</span>
              <span className="text-base font-medium text-ink-900">{inr(remaining)}</span>
            </div>
          </fieldset>

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          <div className="mt-6">
            <button type="submit" disabled={saving} className="btn-primary w-full md:w-auto">
              {saving ? 'Saving' : 'Save booking and block dates'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}