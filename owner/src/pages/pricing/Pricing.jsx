import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyHomestays, updateHomestay } from '../../api/ownerApi';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import SlotDot from '../../components/common/SlotDot';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

const GROUPS = [
  {
    title: 'Slot prices',
    hint: 'Per person',
    fields: [
      { key: 'dayPrice', label: 'Day', prefix: '₹', dot: { day: 'booked' }, min: 1, required: true },
      { key: 'nightPrice', label: 'Night', prefix: '₹', dot: { night: 'booked' }, min: 1, required: true },
    ],
  },
  {
    title: 'Capacity',
    fields: [
      { key: 'maxGuests', label: 'Guests', min: 1, step: 1, required: true },
      { key: 'rooms', label: 'Rooms', min: 1, step: 1, required: true },
    ],
  },
  {
    title: 'Additional charges',
    hint: 'Optional, paid at the homestay',
    fields: [
      { key: 'kitchenCharge', label: 'Kitchen use', prefix: '₹' },
      { key: 'boatPickupCharge', label: 'Boat pickup', prefix: '₹' },
    ],
  },
];

const FIELDS = GROUPS.flatMap((g) => g.fields);

// Pricing and capacity: quick edits to prices, capacity and additional charges.
export default function Pricing() {
  const [homestays, setHomestays] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getMyHomestays()
      .then((res) => setHomestays(res.data || []))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="page text-sm text-red-600">{error}</p>;
  if (!homestays) return <div className="page"><PageSkeleton /></div>;

  return (
    <div className="page">
      <PageHeader
        title="Pricing and capacity"
        description="Guests pay per person for each day or night slot. Additional charges are paid at the homestay."
      />
      {homestays.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="No homestay yet"
            action={
              <Link to="/homestays/new" className="btn-primary">
                <Icon name="add" />
                Add homestay
              </Link>
            }
          />
        </div>
      )}
      <div className="mt-6 flex max-w-4xl flex-col gap-6">
        {homestays.map((h) => (
          <PricingCard key={h._id} homestay={h} />
        ))}
      </div>
    </div>
  );
}

function PricingCard({ homestay }) {
  const [form, setForm] = useState(Object.fromEntries(FIELDS.map((f) => [f.key, homestay[f.key] ?? ''])));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const dirty = FIELDS.some((f) => String(form[f.key]) !== String(homestay[f.key] ?? ''));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const fd = new FormData();
    // Prices and capacity are required (the browser blocks blanks); only the
    // optional extra charges may be left empty, meaning ₹0.
    FIELDS.forEach((f) => fd.append(f.key, form[f.key] === '' && !f.required ? '0' : form[f.key]));
    try {
      const res = await updateHomestay(homestay._id, fd);
      FIELDS.forEach((f) => {
        homestay[f.key] = res.data[f.key];
      });
      setMsg({ ok: true, text: 'Saved. New bookings use these prices.' });
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line p-5">
        {homestay.coverImage?.url && <img src={cldUrl(homestay.coverImage.url, 120)} loading="lazy" decoding="async" alt="" className="h-10 w-14 rounded-md object-cover" />}
        <div className="min-w-0">
          <h2 className="truncate text-base font-medium text-ink-900">{homestay.title}</h2>
          <p className="truncate text-xs text-ink-500">{homestay.address}</p>
        </div>
      </div>

      <div className="divide-y divide-line">
        {GROUPS.map((g) => (
          <fieldset key={g.title} className="grid grid-cols-1 gap-4 p-5 md:grid-cols-[200px_minmax(0,1fr)]">
            <legend className="sr-only">{g.title}</legend>
            <div>
              <p className="text-sm font-medium text-ink-900">{g.title}</p>
              {g.hint && <p className="mt-0.5 text-xs text-ink-500">{g.hint}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              {g.fields.map((f) => (
                <label key={f.key} className="block">
                  <span className="field-label flex items-center gap-1.5">
                    {f.dot && <SlotDot {...f.dot} label={`${f.label} slot`} />}
                    {f.label}
                  </span>
                  <span className="relative block">
                    {f.prefix && (
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500">
                        {f.prefix}
                      </span>
                    )}
                    <input
                      type="number"
                      min={f.min ?? 0}
                      step={f.step ?? 'any'}
                      required={!!f.required}
                      className={`input ${f.prefix ? 'pl-7' : ''}`}
                      value={form[f.key]}
                      onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                    />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line bg-sand-50 px-5 py-4">
        <button className="btn-primary" disabled={saving || !dirty}>
          {saving ? 'Saving' : 'Save changes'}
        </button>
        <Link to={`/homestays/${homestay._id}/edit`} className="btn-ghost">
          Edit full listing
        </Link>
        {msg && <p className={`text-sm ${msg.ok ? 'text-lake-800' : 'text-red-600'}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
