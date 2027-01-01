import { useCallback, useEffect, useMemo, useState } from 'react';
import { listDiscounts, createDiscount, updateDiscount, setDiscountActive, deleteDiscount, listHomestayOptions } from '../../api/adminApi';
import { Page, DataList, Status, Modal, KeepWhileClosing, Field, Toggle, Tabs, Choice, SearchInput, toast, useAsk, useDirty } from '../../components/ui';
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
  if (!d.isActive) return { tone: 'mute', label: 'Inactive' };
  if (hasEnded(d, today)) return { tone: 'mute', label: 'Ended' };
  const starts = d.scheduleType === 'range' ? d.startDate : d.scheduleType === 'dates' ? [...(d.dates || [])].sort()[0] : null;
  if (starts && starts > today) return { tone: 'ink', label: 'Scheduled' };
  return { tone: 'ok', label: 'Active' };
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

const usageText = (d) => `${d.totalUsed} booking${d.totalUsed === 1 ? '' : 's'}`;
const limitText = (d) => (d.bookingLimitPerHomestay ? `first ${d.bookingLimitPerHomestay} per homestay` : '');
const titleOf = (d) => d.name || 'Untitled discount';

export default function Discounts() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // discount, or {} for new
  const [usage, setUsage] = useState(null);
  const [filter, setFilter] = useState('all');
  const ask = useAsk();

  const load = useCallback(() => {
    setLoading(true);
    listDiscounts()
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const replace = (d) => setRows((list) => list.map((x) => (x._id === d._id ? d : x)));

  const setActive = async (d, isActive, undo) => {
    try {
      const res = await setDiscountActive(d._id, isActive);
      replace(res.data);
      toast(`${titleOf(d)} ${isActive ? 'activated' : 'deactivated'}`, { undo });
    } catch (err) {
      toast(err.message, { error: true });
    }
  };
  const toggle = (d) => setActive(d, !d.isActive, () => setActive(d, d.isActive));

  const remove = async (d) => {
    const sure = await ask({
      title: d.name ? `Remove “${d.name}”?` : 'Remove this discount?',
      body: "Bookings already made keep their prices. This can't be undone.",
      action: 'Remove discount',
    });
    if (!sure) return;
    try {
      await deleteDiscount(d._id);
      setRows((list) => list.filter((x) => x._id !== d._id));
      toast('Discount removed');
    } catch (err) {
      toast(err.message, { error: true });
    }
  };

  const shown = rows.filter((d) => filter === 'all' || status(d).label.toLowerCase() === filter);

  const usageButton = (d) => (
    <button type="button" className="link" aria-label={`${usageText(d)}, ${titleOf(d)}`} onClick={(e) => { e.stopPropagation(); setUsage(d); }}>
      {usageText(d)}
    </button>
  );
  const actions = (d) => (
    <span className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <Toggle name={`${titleOf(d)} is active`} checked={d.isActive} onChange={() => toggle(d)} />
      <button type="button" className="btn-icon hover:text-bad" aria-label={`Remove ${titleOf(d)}`} onClick={() => remove(d)}>
        <Icon name="delete" />
      </button>
    </span>
  );

  return (
    <Page
      title="Discounts"
      subtitle="Lower day, night or kitchen prices on chosen dates. If an owner's own discount covers the same date, the guest gets the lower price."
      actions={<button type="button" className="btn-primary" onClick={() => setEditing({})}>New discount</button>}
    >
      <Tabs label="Status" value={filter} onChange={setFilter} options={['all', 'active', 'scheduled', 'ended', 'inactive']} />
      <div className="pt-3">
        <DataList
          rows={shown}
          loading={loading}
          error={error}
          emptyTitle={rows.length ? 'No discounts with this status' : 'No discounts yet'}
          emptySubtitle={rows.length ? undefined : 'For example: ₹400 day stays Monday to Friday for the first 5 bookings of every homestay.'}
          onRowClick={(d) => setEditing(d)}
          columns={[
            { key: 'name', header: 'Discount', render: (d) => <span className="font-medium text-ink-900">{titleOf(d)}</span> },
            { key: 'when', header: 'When', render: scheduleText },
            { key: 'prices', header: 'Price', render: (d) => pricesText(d).map((t) => <p key={t} className="whitespace-nowrap text-ink-900">{t}</p>) },
            { key: 'homestays', header: 'Homestays', render: homestaysText },
            { key: 'usage', header: 'Used', render: (d) => <>{usageButton(d)}<p className="sub">{limitText(d)}</p></> },
            { key: 'status', header: 'Status', render: (d) => { const s = status(d); return <Status tone={s.tone}>{s.label}</Status>; } },
            { key: 'actions', header: <span className="sr-only">Actions</span>, render: actions },
          ]}
          card={(d) => {
            const s = status(d);
            return (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium text-ink-900">{titleOf(d)}</p>
                  <Status tone={s.tone}>{s.label}</Status>
                </div>
                <p className="text-ink-900">{pricesText(d).join(', ')}</p>
                <p className="text-ink-700">{scheduleText(d)}</p>
                <p className="text-ink-700">{homestaysText(d)}</p>
                <div className="flex items-center justify-between">
                  <span>{usageButton(d)} <span className="sub">{limitText(d)}</span></span>
                  {actions(d)}
                </div>
              </>
            );
          }}
        />
      </div>

      <KeepWhileClosing>
        {editing && (
          <DiscountForm
            discount={editing}
            onClose={() => setEditing(null)}
            onSaved={(saved, isNew) => {
              setEditing(null);
              toast(isNew ? 'Discount created' : 'Discount saved');
              if (isNew) setRows((list) => [saved, ...list]);
              else replace(saved);
            }}
          />
        )}
      </KeepWhileClosing>
      <KeepWhileClosing>{usage && <UsageModal discount={usage} onClose={() => setUsage(null)} />}</KeepWhileClosing>
    </Page>
  );
}

const PRICE_FIELDS = [
  { key: 'dayPrice', normal: 'dayPrice', label: 'Day price', hint: 'Per person' },
  { key: 'nightPrice', normal: 'nightPrice', label: 'Night price', hint: 'Per person' },
  { key: 'kitchenPrice', normal: 'kitchenCharge', label: 'Kitchen use charge', hint: 'Enter 0 to make it free', allowZero: true },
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
  const dirty = useDirty({ name, prices, appliesToAll, homestayIds, scheduleType, dates, startDate, endDate, weekdays, limit });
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
    <Modal
      open
      title={isNew ? 'New discount' : 'Edit discount'}
      onClose={onClose}
      wide
      dirty={dirty}
      busy={saving}
      error={error}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="discount-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create discount' : 'Save changes'}</button>
        </>
      }
    >
      <form id="discount-form" onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Field label="Name (only admins see this)">
          <input className="input" maxLength={80} placeholder="Weekday launch offer" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>

        <div>
          <p className="field-label">Homestays</p>
          <Choice
            label="Homestays"
            value={appliesToAll ? 'all' : 'selected'}
            onChange={(v) => setAppliesToAll(v === 'all')}
            options={[{ value: 'all', label: 'All homestays' }, { value: 'selected', label: 'Selected only' }]}
          />
          {!appliesToAll && (
            <div className="mt-3 rounded-lg border border-line p-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Find a homestay" />
              <div className="mt-2 grid max-h-52 grid-cols-1 gap-x-6 overflow-y-auto md:grid-cols-2">
                {listed.map((h) => (
                  <label key={h._id} className="flex items-center gap-2 rounded px-2 py-2 hover:bg-wash-100 md:py-1">
                    <input type="checkbox" checked={homestayIds.includes(h._id)} onChange={() => toggleHomestay(h._id)} />
                    <span className="min-w-0 flex-1 truncate">{h.title}</span>
                    <span className="sub shrink-0">{inr(h.dayPrice)} / {inr(h.nightPrice)}</span>
                  </label>
                ))}
                {listed.length === 0 && <p className="px-2 py-1.5 text-ink-500">No homestays found.</p>}
              </div>
              <p className="sub mt-2 px-2">{homestayIds.length} selected. Prices shown are day / night.</p>
            </div>
          )}
        </div>

        <div>
          <p className="field-label">Discounted prices</p>
          <p className="sub mb-3 max-w-prose">
            These replace the normal prices. Leave one blank to keep the normal price. The kitchen charge is paid at the homestay and is not part of the booking total.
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
                        {normal > 0 ? `Normally ${inr(normal)}` : 'No kitchen use charge'}
                        {off > 0 && <span className="font-medium text-ok">, {off}% off</span>}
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
            <p className="sub mt-2">
              Lowers the price at {reach} of {targets.length} homestay{targets.length === 1 ? '' : 's'}.{reach < targets.length && ' The rest already charge this or less.'}
            </p>
          )}
        </div>

        <div>
          <p className="field-label">Dates it applies to</p>
          <p className="sub mb-3">Checked against the dates of the stay, not the day of booking.</p>
          <Choice label="Dates it applies to" value={scheduleType} onChange={setScheduleType} options={SCHEDULE_OPTIONS} />

          <div className="mt-4">
            {scheduleType === 'dates' && <DateMultiPicker value={dates} onChange={setDates} />}

            {scheduleType === 'range' && (
              <div className="grid grid-cols-2 gap-4 md:max-w-sm">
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
              <div className="max-w-md">
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((w) => {
                    const on = weekdays.includes(w.value);
                    return (
                      <button
                        key={w.value}
                        type="button"
                        aria-pressed={on}
                        aria-label={w.long}
                        onClick={() => toggleWeekday(w.value)}
                        className={`flex h-11 items-center press justify-center rounded border text-sm md:h-9 ${on ? 'border-lake-700 bg-lake-700 font-medium text-white' : 'border-ink-300 bg-white text-ink-700 hover:bg-wash-50'}`}
                      >
                        {w.short}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4">
                  {WEEKDAY_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      aria-pressed={sameDays(weekdays, p.days)}
                      onClick={() => setWeekdays(p.days)}
                      className={`min-h-[40px] text-xs md:min-h-0 ${sameDays(weekdays, p.days) ? 'font-semibold text-ink-900' : 'link'}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="sub mt-2">Repeats every week until you turn it off or remove it.</p>
              </div>
            )}

            {scheduleType === 'always' && <p className="text-ink-700">Every day, until you turn it off or remove it.</p>}
          </div>
        </div>

        <Field
          label="Limit to each homestay's first bookings"
          hint="With 5, each homestay's first 5 confirmed online bookings get the discount. Leave empty for no limit."
        >
          <input className="input md:!w-40" type="number" min="1" step="1" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}

function UsageModal({ discount: d, onClose }) {
  const limit = d.bookingLimitPerHomestay;
  return (
    <Modal open title={`Usage of ${titleOf(d)}`} onClose={onClose}>
      <p className="text-ink-700">
        Used on {d.totalUsed} confirmed booking{d.totalUsed === 1 ? '' : 's'}.{limit ? ` Each homestay can use it ${limit} time${limit === 1 ? '' : 's'}.` : ''}
      </p>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {d.usage.length === 0 && <li className="py-3 text-ink-500">No confirmed bookings have used this discount yet.</li>}
        {d.usage.map((u) => (
          <li key={u.homestayId} className="flex items-baseline justify-between gap-3 py-2">
            <span className="text-ink-900">{u.title}</span>
            <span>
              {limit && u.used >= limit && <span className="mr-3"><Status tone="warn">Limit reached</Status></span>}
              {limit ? `${u.used} of ${limit}` : u.used}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
