import { useCallback, useEffect, useMemo, useState } from 'react';
import { listDiscounts, createDiscount, updateDiscount, setDiscountActive, deleteDiscount, listHomestayOptions } from '../../api/adminApi';
import { Page, DataList, Badge, Modal, Field, Toggle, Notice, FilterPills } from '../../components/ui';
import Icon from '../../components/common/Icon';
import { inr, todayLocal } from '../../utils/format';
import DateMultiPicker from './DateMultiPicker';
import { SCHEDULE_OPTIONS, WEEKDAYS, scheduleText, hasEnded, percentOff } from './scheduleText';

// Discounts (Phumsang offers): Day / Night per-person prices and/or a kitchen
// use charge for one, several or all homestays, on chosen dates, a range,
// weekdays or always. Same rules as owner discounts; where both cover a date
// and slot, the guest gets the lowest price. Online bookings only.

const WEEKDAY_PRESETS = [
  { label: 'Mon–Fri', days: [1, 2, 3, 4, 5] },
  { label: 'Sat–Sun', days: [6, 0] },
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
];
const sameDays = (a, b) => a.length === b.length && a.every((d) => b.includes(d));

const has = (v) => v !== null && v !== undefined && v !== '';
const kitchenText = (v) => (Number(v) === 0 ? 'Free' : inr(v));

const status = (d, today = todayLocal()) => {
  if (!d.isActive) return { tone: 'ink', label: 'Inactive' };
  if (hasEnded(d, today)) return { tone: 'red', label: 'Ended' };
  const starts = d.scheduleType === 'range' ? d.startDate : d.scheduleType === 'dates' ? [...(d.dates || [])].sort()[0] : null;
  if (starts && starts > today) return { tone: 'violet', label: 'Scheduled' };
  return { tone: 'green', label: 'Active' };
};

const pricesText = (d) =>
  [
    has(d.dayPrice) && `Day ${inr(d.dayPrice)}`,
    has(d.nightPrice) && `Night ${inr(d.nightPrice)}`,
    has(d.kitchenPrice) && `Kitchen ${kitchenText(d.kitchenPrice)}`,
  ].filter(Boolean);

const homestaysText = (d) => {
  if (d.appliesToAll) return 'All homestays';
  const list = d.homestays || [];
  if (list.length <= 2) return list.map((h) => h.title).join(', ');
  return `${list[0].title} +${list.length - 1} more`;
};

const usageText = (d) => {
  if (!d.bookingLimitPerHomestay) return `${d.totalUsed} booking${d.totalUsed === 1 ? '' : 's'}`;
  return `${d.totalUsed} used · first ${d.bookingLimitPerHomestay} per homestay`;
};

export default function Discounts() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // discount, or {} for new
  const [usage, setUsage] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(() => {
    setLoading(true);
    listDiscounts()
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const replace = (d) => setRows((list) => list.map((x) => (x._id === d._id ? d : x)));

  const toggle = async (d) => {
    setError('');
    try {
      const res = await setDiscountActive(d._id, !d.isActive);
      replace(res.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (d) => {
    if (!window.confirm(`Remove the discount${d.name ? ` “${d.name}”` : ''}? Bookings already made keep their prices.`)) return;
    setError('');
    try {
      await deleteDiscount(d._id);
      setRows((list) => list.filter((x) => x._id !== d._id));
    } catch (err) {
      setError(err.message);
    }
  };

  const shown = rows.filter((d) => filter === 'all' || status(d).label.toLowerCase() === filter);

  const actions = (d) => (
    <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <Toggle checked={d.isActive} onChange={() => toggle(d)} />
      <button className="btn-ghost h-9 w-9 px-0" aria-label="Remove discount" onClick={() => remove(d)}>
        <Icon name="delete" />
      </button>
    </span>
  );

  return (
    <Page
      title="Discounts"
      subtitle="Lower Day, Night or kitchen use prices for one, several or all homestays. If an owner discount covers the same date, the guest gets the lower price."
      actions={<button className="btn-primary" onClick={() => setEditing({})}><Icon name="add" />New discount</button>}
    >
      <FilterPills value={filter} onChange={setFilter} options={['all', 'active', 'scheduled', 'ended', 'inactive']} />
      <div className="mt-4">
        <DataList
          rows={shown}
          loading={loading}
          error={error}
          emptyTitle="No discounts yet"
          emptySubtitle="For example: ₹400 day stays Monday to Friday for the first 5 bookings of every homestay."
          emptyIcon="percent"
          onRowClick={(d) => setEditing(d)}
          columns={[
            { key: 'name', header: 'Discount', render: (d) => <><p className="font-medium text-ink-900">{d.name || 'Untitled discount'}</p><p className="text-xs text-ink-500">{scheduleText(d)}</p></> },
            { key: 'prices', header: 'Prices', render: (d) => pricesText(d).map((t) => <p key={t} className="text-sm">{t}</p>) },
            { key: 'homestays', header: 'Homestays', render: (d) => <span className="text-sm">{homestaysText(d)}</span> },
            {
              key: 'usage',
              header: 'Used',
              render: (d) => (
                <button className="text-left text-sm text-lake-700" onClick={(e) => { e.stopPropagation(); setUsage(d); }}>
                  {usageText(d)}
                </button>
              ),
            },
            { key: 'status', header: 'Status', render: (d) => { const s = status(d); return <Badge tone={s.tone}>{s.label}</Badge>; } },
            { key: 'actions', header: '', render: actions },
          ]}
          card={(d) => {
            const s = status(d);
            return (
              <>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-ink-900">{d.name || 'Untitled discount'}</p>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </div>
                <p className="text-sm text-ink-700">{pricesText(d).join(' · ')}</p>
                <p className="text-xs text-ink-500">{scheduleText(d)} · {homestaysText(d)}</p>
                <div className="mt-2 flex items-center justify-between">
                  <button className="text-xs text-lake-700" onClick={(e) => { e.stopPropagation(); setUsage(d); }}>{usageText(d)}</button>
                  {actions(d)}
                </div>
              </>
            );
          }}
        />
      </div>

      {editing && (
        <DiscountForm
          discount={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            if (isNew) setRows((list) => [saved, ...list]);
            else replace(saved);
          }}
        />
      )}
      {usage && <UsageModal discount={usage} onClose={() => setUsage(null)} />}
    </Page>
  );
}

const PRICE_FIELDS = [
  { key: 'dayPrice', normal: 'dayPrice', label: 'Day price', hint: 'per person' },
  { key: 'nightPrice', normal: 'nightPrice', label: 'Night price', hint: 'per person' },
  { key: 'kitchenPrice', normal: 'kitchenCharge', label: 'Kitchen use charge', hint: '₹0 = free', allowZero: true },
];

function DiscountForm({ discount, onClose, onSaved }) {
  const isNew = !discount._id;
  const today = todayLocal();
  const str = (v) => (has(v) ? String(v) : '');

  const [name, setName] = useState(discount.name || '');
  const [prices, setPrices] = useState({
    dayPrice: str(discount.dayPrice),
    nightPrice: str(discount.nightPrice),
    kitchenPrice: str(discount.kitchenPrice),
  });
  const [appliesToAll, setAppliesToAll] = useState(discount.appliesToAll !== false);
  const [homestayIds, setHomestayIds] = useState((discount.homestays || []).map((h) => h._id));
  const [scheduleType, setScheduleType] = useState(discount.scheduleType || 'weekly');
  const [dates, setDates] = useState(discount.dates || []);
  const [startDate, setStartDate] = useState(discount.startDate || '');
  const [endDate, setEndDate] = useState(discount.endDate || '');
  const [weekdays, setWeekdays] = useState(discount.weekdays?.length ? discount.weekdays : [1, 2, 3, 4, 5]);
  const [limit, setLimit] = useState(str(discount.bookingLimitPerHomestay));
  const [homestays, setHomestays] = useState([]);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listHomestayOptions().then((res) => setHomestays(res.data || [])).catch(() => {});
  }, []);

  const targets = useMemo(
    () => (appliesToAll ? homestays : homestays.filter((h) => homestayIds.includes(h._id))),
    [appliesToAll, homestays, homestayIds]
  );
  const single = !appliesToAll && targets.length === 1 ? targets[0] : null;

  // Homestays where at least one entered price is below the normal one.
  const reach = targets.filter((h) =>
    PRICE_FIELDS.some((f) => prices[f.key].trim() !== '' && Number(prices[f.key]) < Number(h[f.normal] || 0))
  ).length;
  const anyPrice = PRICE_FIELDS.some((f) => prices[f.key].trim() !== '');

  const toggleHomestay = (id) => setHomestayIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const toggleWeekday = (v) => setWeekdays((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));

  const validate = () => {
    if (!anyPrice) return 'Enter a discounted Day price, Night price or kitchen use charge.';
    for (const f of PRICE_FIELDS) {
      const v = prices[f.key].trim();
      if (v === '') continue;
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || (!f.allowZero && n === 0)) return `${f.label} must be ${f.allowZero ? '₹0 or more' : 'more than ₹0'}.`;
      if (!appliesToAll) {
        for (const h of targets) {
          const normal = Number(h[f.normal] || 0);
          if (f.key === 'kitchenPrice' && normal <= 0) return `${h.title} has no kitchen use charge, so it cannot get a kitchen discount.`;
          if (n >= normal) return `${f.label} must be less than ${h.title}'s normal price of ${inr(normal)}.`;
        }
      }
    }
    if (!appliesToAll && homestayIds.length === 0) return 'Select at least one homestay, or apply to all homestays.';
    if (scheduleType === 'dates' && dates.length === 0) return 'Select at least one date.';
    if (scheduleType === 'range') {
      if (!startDate || !endDate) return 'Choose a start date and an end date.';
      if (endDate < startDate) return 'The end date must be on or after the start date.';
      if (endDate < today) return 'The date range is in the past.';
    }
    if (scheduleType === 'weekly' && weekdays.length === 0) return 'Select at least one weekday.';
    if (limit.trim() !== '' && !(Number.isInteger(Number(limit)) && Number(limit) > 0)) return 'The booking limit must be a whole number above 0, or empty for no limit.';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    const num = (v) => (v.trim() === '' ? null : Number(v));
    const payload = {
      name: name.trim(),
      dayPrice: num(prices.dayPrice),
      nightPrice: num(prices.nightPrice),
      kitchenPrice: num(prices.kitchenPrice),
      appliesToAll,
      homestayIds: appliesToAll ? [] : homestayIds,
      scheduleType,
      ...(scheduleType === 'dates' ? { dates } : {}),
      ...(scheduleType === 'range' ? { startDate, endDate } : {}),
      ...(scheduleType === 'weekly' ? { weekdays } : {}),
      bookingLimitPerHomestay: limit.trim() === '' ? null : Number(limit),
    };
    setError('');
    setSaving(true);
    try {
      const res = isNew ? await createDiscount(payload) : await updateDiscount(discount._id, payload);
      onSaved(res.data, isNew);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const q = search.trim().toLowerCase();
  const listed = q ? homestays.filter((h) => h.title.toLowerCase().includes(q)) : homestays;

  return (
    <Modal open title={isNew ? 'New discount' : 'Edit discount'} onClose={() => !saving && onClose()} wide>
      <form onSubmit={submit} noValidate className="space-y-6">
        <Field label="Name (only admins see this)">
          <input className="input" maxLength={80} placeholder="e.g. Weekday launch offer" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>

        <section>
          <p className="mb-2 text-sm font-semibold text-ink-900">Homestays</p>
          <FilterPills
            value={appliesToAll ? 'all' : 'selected'}
            onChange={(v) => setAppliesToAll(v === 'all')}
            options={[{ value: 'all', label: 'All homestays' }, { value: 'selected', label: 'Selected only' }]}
          />
          {!appliesToAll && (
            <div className="mt-3 rounded-lg border border-line p-2">
              <input className="input mb-2" placeholder="Search homestays" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="grid max-h-52 grid-cols-1 gap-1 overflow-y-auto md:grid-cols-2">
                {listed.map((h) => (
                  <label key={h._id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-sand-100">
                    <input type="checkbox" checked={homestayIds.includes(h._id)} onChange={() => toggleHomestay(h._id)} />
                    <span className="min-w-0 flex-1 truncate">{h.title}</span>
                    <span className="shrink-0 text-xs text-ink-500">{inr(h.dayPrice)} / {inr(h.nightPrice)}</span>
                  </label>
                ))}
                {listed.length === 0 && <p className="px-2 py-1.5 text-sm text-ink-500">No homestays found.</p>}
              </div>
              <p className="mt-2 px-1 text-xs text-ink-500">{homestayIds.length} selected</p>
            </div>
          )}
        </section>

        <section>
          <p className="text-sm font-semibold text-ink-900">Discounted prices</p>
          <p className="mb-3 mt-0.5 text-xs text-ink-500">
            These replace the normal prices. Leave a price blank to keep the normal one. The kitchen use charge is paid at the homestay and is not part of the booking total.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PRICE_FIELDS.map((f) => {
              const v = prices[f.key];
              const normal = single ? Number(single[f.normal] || 0) : null;
              const off = single && v.trim() !== '' ? percentOff(normal, Number(v)) : 0;
              return (
                <Field
                  key={f.key}
                  label={`${f.label} (₹)`}
                  hint={
                    single ? (
                      <>
                        {normal > 0 ? `Normal ${inr(normal)}` : 'No kitchen use charge'}
                        {off > 0 && <span className="ml-1.5 font-semibold text-green-700">· {off}% off</span>}
                      </>
                    ) : (
                      f.hint
                    )
                  }
                >
                  <input
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={f.allowZero ? '0' : '1'}
                    step="any"
                    value={v}
                    disabled={single && f.key === 'kitchenPrice' && !(normal > 0)}
                    onChange={(e) => setPrices((p) => ({ ...p, [f.key]: e.target.value }))}
                  />
                </Field>
              );
            })}
          </div>
          {anyPrice && !single && homestays.length > 0 && (
            <p className="mt-2 text-xs text-ink-500">
              Applies where the normal price is higher: {reach} of {targets.length} homestay{targets.length === 1 ? '' : 's'}.
            </p>
          )}
        </section>

        <section>
          <p className="text-sm font-semibold text-ink-900">When does it apply?</p>
          <p className="mt-0.5 text-xs text-ink-500">Matched against the stay dates the guest books.</p>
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
                  className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${on ? 'border-lake-800 bg-lake-50' : 'border-line bg-white hover:bg-sand-50'}`}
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
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Start date">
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
                </Field>
                <Field label="End date">
                  <input type="date" className="input" min={startDate || today} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </Field>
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
                        className={`flex h-11 items-center justify-center rounded-lg border text-sm font-medium transition-colors ${on ? 'border-lake-800 bg-lake-800 text-white' : 'border-line bg-white text-ink-700 hover:bg-sand-50'}`}
                      >
                        {w.short}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {WEEKDAY_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setWeekdays(p.days)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${sameDays(weekdays, p.days) ? 'border-lake-800 bg-lake-50 text-lake-800' : 'border-line text-ink-700 hover:bg-sand-50'}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-ink-500">Repeats every week until you turn it off or remove it.</p>
              </div>
            )}

            {scheduleType === 'always' && (
              <p className="rounded-lg bg-sand-100 px-3 py-2.5 text-sm text-ink-700">The discount applies every day until you turn it off or remove it.</p>
            )}
          </div>
        </section>

        <Field
          label="Only the first N online bookings of each homestay"
          hint="e.g. 5: every covered homestay gets the discount on its first 5 confirmed bookings that use it. Empty = no limit."
        >
          <input className="input md:max-w-xs" type="number" min="1" step="1" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </Field>

        {error && <Notice tone="red">{error}</Notice>}
        <div className="flex gap-2">
          <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create discount' : 'Save changes'}</button>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function UsageModal({ discount: d, onClose }) {
  const limit = d.bookingLimitPerHomestay;
  return (
    <Modal open title={`${d.name || 'Discount'} usage`} onClose={onClose}>
      <p className="text-sm text-ink-700">
        Used on <strong>{d.totalUsed}</strong> confirmed booking{d.totalUsed === 1 ? '' : 's'}
        {limit ? <> · limit <strong>{limit}</strong> per homestay</> : null}
      </p>
      <div className="mt-3 divide-y divide-line">
        {d.usage.length === 0 && <p className="py-4 text-sm text-ink-500">No confirmed bookings have used this discount yet.</p>}
        {d.usage.map((u) => (
          <div key={u.homestayId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span className="text-ink-900">{u.title}</span>
            <span className="flex items-center gap-2">
              {limit ? `${u.used} / ${limit}` : u.used}
              {limit && u.used >= limit && <Badge tone="amber">Limit reached</Badge>}
            </span>
          </div>
        ))}
      </div>
    </Modal>
  );
}
