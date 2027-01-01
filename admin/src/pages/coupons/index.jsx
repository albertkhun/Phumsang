import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listCoupons, getCoupon, createCoupon, updateCoupon, setCouponStatus, listHomestayOptions } from '../../api/adminApi';
import { Page, DataList, Status, Modal, KeepWhileClosing, Field, Toggle, Tabs, Choice, toast, useDirty } from '../../components/ui';
import { BookingStatus } from '../../components/booking/bookingColumns';
import { inr, fmtShortDate, toLocalInput } from '../../utils/format';

// Who bears the discount in the owner payout. (The old "depends on plan"
// option is gone; plans no longer affect coupons.)
const FUNDING = {
  platform: 'Phumsang',
  owner: 'The owner',
};

const discountText = (c) =>
  c.discountType === 'per_person' ? `${inr(c.value)} off per person` : c.discountType === 'percent' ? `${c.value}% off${c.maxDiscount ? ` (max ${inr(c.maxDiscount)})` : ''}` : `${inr(c.value)} off`;

const STAYS = { all: 'Day and night stays', day: 'Day stays only', night: 'Night stays only' };
const stayText = (c) => STAYS[c.stayType] || STAYS.all;
const homestaysText = (c) => {
  if (c.appliesToAll) return 'All homestays';
  const list = c.homestays || [];
  return list.length === 1 ? list[0].title : `${list.length} homestays`;
};

// "From 10 Jan 2027 until 1 Mar 2027"
const datesText = (c) =>
  [c.startsAt && `From ${fmtShortDate(c.startsAt)}`, c.endsAt && `${c.startsAt ? 'until' : 'Until'} ${fmtShortDate(c.endsAt)}`].filter(Boolean).join(' ') || 'No end date';
const usedText = (c) => (c.totalUsageLimit ? `${c.usageCount} of ${c.totalUsageLimit}` : String(c.usageCount));

const VALUE_LABEL = { fixed: 'Discount (₹)', percent: 'Discount (%)', per_person: 'Discount per person (₹)' };
// "2 guests, 1 night: ₹100 off"
const perPersonExample = ({ value, stayType }) =>
  Number(value) > 0
    ? `2 guests, 1 ${stayType === 'day' ? 'day' : 'night'}: ${inr(Number(value) * 2)} off`
    : "Taken off each guest's price, for every day or night booked.";

const validity = (c) => {
  const now = new Date();
  if (!c.isActive) return { tone: 'mute', label: 'Inactive' };
  if (c.startsAt && new Date(c.startsAt) > now) return { tone: 'ink', label: 'Scheduled' };
  if (c.endsAt && new Date(c.endsAt) < now) return { tone: 'mute', label: 'Expired' };
  if (c.totalUsageLimit && c.usageCount >= c.totalUsageLimit) return { tone: 'warn', label: 'Used up' };
  return { tone: 'ok', label: 'Active' };
};

export default function Coupons() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // coupon or {} for new
  const [usageId, setUsageId] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(() => {
    setLoading(true);
    listCoupons()
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const setActive = async (c, isActive, undo) => {
    try {
      await setCouponStatus(c._id, isActive);
      load();
      toast(`${c.code} ${isActive ? 'activated' : 'deactivated'}`, { undo });
    } catch (err) {
      toast(err.message, { error: true });
    }
  };
  const toggle = (c) => setActive(c, !c.isActive, () => setActive(c, c.isActive));

  const shown = rows.filter((c) => filter === 'all' || validity(c).label.toLowerCase() === filter);

  const usageButton = (c, text) => (
    <button type="button" className="link" aria-label={`Bookings that used ${c.code}`} onClick={(e) => { e.stopPropagation(); setUsageId(c._id); }}>
      {text}
    </button>
  );
  const activeToggle = (c) => (
    <span onClick={(e) => e.stopPropagation()}>
      <Toggle name={`${c.code} is active`} checked={c.isActive} onChange={() => toggle(c)} />
    </span>
  );

  return (
    <Page
      title="Coupons"
      subtitle="Codes guests enter at checkout. The discount comes off the balance paid at the homestay, never the online advance."
      actions={<button type="button" className="btn-primary" onClick={() => setEditing({})}>New coupon</button>}
    >
      <Tabs label="Status" value={filter} onChange={setFilter} options={['all', 'active', 'scheduled', 'expired', 'inactive']} />
      <div className="pt-3">
        <DataList
          rows={shown}
          loading={loading}
          error={error}
          emptyTitle={rows.length ? 'No coupons with this status' : 'No coupons yet'}
          emptySubtitle={rows.length ? undefined : 'Create codes like PHUMSANG200OFF or DIWALI20.'}
          onRowClick={(c) => setEditing(c)}
          columns={[
            { key: 'code', header: 'Code', render: (c) => <><p className="code">{c.code}</p><p className="sub">{c.description}</p></> },
            { key: 'discount', header: 'Discount', render: (c) => <><p className="text-ink-900">{discountText(c)}</p>{c.minBookingAmount > 0 && <p className="sub">bookings from {inr(c.minBookingAmount)}</p>}</> },
            { key: 'for', header: 'Valid for', render: (c) => <><p>{stayText(c)}</p><p className="sub">{homestaysText(c)}</p></> },
            { key: 'dates', header: 'Dates', render: datesText },
            { key: 'funded', header: 'Paid for by', render: (c) => (c.fundedBy === 'platform' ? 'Phumsang' : 'Owner') },
            { key: 'usage', header: 'Used', num: true, render: (c) => usageButton(c, usedText(c)) },
            { key: 'given', header: 'Given', num: true, render: (c) => inr(c.discountGiven) },
            { key: 'status', header: 'Status', render: (c) => { const v = validity(c); return <Status tone={v.tone}>{v.label}</Status>; } },
            { key: 'toggle', header: 'On', render: activeToggle },
          ]}
          card={(c) => {
            const v = validity(c);
            return (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="code">{c.code}</p>
                  <Status tone={v.tone}>{v.label}</Status>
                </div>
                <p className="mt-0.5 text-ink-900">{discountText(c)}</p>
                <p className="text-ink-700">{stayText(c)}, {homestaysText(c).toLowerCase()}</p>
                <div className="flex items-center justify-between">
                  {usageButton(c, `Used ${usedText(c)}`)}
                  {activeToggle(c)}
                </div>
              </>
            );
          }}
        />
      </div>

      <KeepWhileClosing>
        {editing && (
          <CouponForm
            coupon={editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              toast(editing._id ? 'Coupon saved' : 'Coupon created');
              load();
            }}
          />
        )}
      </KeepWhileClosing>
      <KeepWhileClosing>{usageId && <UsageModal id={usageId} onClose={() => setUsageId(null)} />}</KeepWhileClosing>
    </Page>
  );
}

const blank = {
  code: '',
  description: '',
  discountType: 'fixed',
  value: '',
  maxDiscount: '',
  minBookingAmount: '',
  stayType: 'all',
  appliesToAll: true,
  homestayIds: [],
  startsAt: '',
  endsAt: '',
  totalUsageLimit: '',
  perCustomerLimit: '',
  firstBookingsPerHomestay: '',
  fundedBy: 'platform',
  isActive: true,
};

function CouponForm({ coupon, onClose, onSaved }) {
  const isNew = !coupon._id;
  const [form, setForm] = useState(() =>
    isNew
      ? blank
      : {
          ...blank,
          ...Object.fromEntries(Object.entries(coupon).map(([k, v]) => [k, v === null ? '' : v])),
          homestayIds: (coupon.homestays || []).map((h) => h._id),
          startsAt: toLocalInput(coupon.startsAt),
          endsAt: toLocalInput(coupon.endsAt),
        }
  );
  const dirty = useDirty(form);
  const [homestays, setHomestays] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listHomestayOptions().then((res) => setHomestays(res.data)).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const toggleHomestay = (id) =>
    setForm((f) => ({ ...f, homestayIds: f.homestayIds.includes(id) ? f.homestayIds.filter((x) => x !== id) : [...f.homestayIds, id] }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      ...form,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    };
    try {
      if (isNew) await createCoupon(payload);
      else await updateCoupon(coupon._id, payload);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={isNew ? 'New coupon' : `Edit ${coupon.code}`}
      onClose={onClose}
      wide
      dirty={dirty}
      busy={saving}
      error={error}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="coupon-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create coupon' : 'Save changes'}</button>
        </>
      }
    >
      <form id="coupon-form" onSubmit={submit} className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
        <Field label="Coupon code" hint="Letters, numbers, - or _. For example PHUMSANG200OFF.">
          <input className="input font-mono uppercase" value={form.code} onChange={set('code')} required />
        </Field>
        <Field label="Description (shown to guests)">
          <input className="input" value={form.description} onChange={set('description')} placeholder="₹200 off your stay" />
        </Field>

        <Field label="Discount type">
          <select className="input" value={form.discountType} onChange={set('discountType')}>
            <option value="fixed">Fixed amount (₹)</option>
            <option value="per_person">₹ off per person</option>
            <option value="percent">Percentage (%)</option>
          </select>
        </Field>
        <Field label={VALUE_LABEL[form.discountType]} hint={form.discountType === 'per_person' ? perPersonExample(form) : undefined}>
          <input className="input" type="number" min="1" step="any" value={form.value} onChange={set('value')} required />
        </Field>
        {form.discountType === 'percent' && (
          <Field label="Maximum discount (₹)" hint="Cap for percentage offers. Leave empty for no cap.">
            <input className="input" type="number" min="0" value={form.maxDiscount} onChange={set('maxDiscount')} />
          </Field>
        )}
        <Field label="Smallest booking it works on (₹)" hint="Leave empty for any booking.">
          <input className="input" type="number" min="0" value={form.minBookingAmount} onChange={set('minBookingAmount')} />
        </Field>

        <Field label="Who pays for the discount" hint="When Phumsang pays, the discount is added to the owner's payout.">
          <select className="input" value={form.fundedBy} onChange={set('fundedBy')}>
            {Object.entries(FUNDING).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>

        <Field label="Starts">
          <input className="input" type="datetime-local" value={form.startsAt} onChange={set('startsAt')} />
        </Field>
        <Field label="Expires">
          <input className="input" type="datetime-local" value={form.endsAt} onChange={set('endsAt')} />
        </Field>

        <Field label="Total usage limit" hint="Leave empty for no limit.">
          <input className="input" type="number" min="1" value={form.totalUsageLimit} onChange={set('totalUsageLimit')} />
        </Field>
        <Field label="Uses per customer" hint="Counted by account, or by phone for guests without one.">
          <input className="input" type="number" min="1" value={form.perCustomerLimit} onChange={set('perCustomerLimit')} />
        </Field>
        <Field label="Only a homestay's first N online bookings" hint="For example 3 for a launch offer. Leave empty for no limit.">
          <input className="input" type="number" min="1" value={form.firstBookingsPerHomestay} onChange={set('firstBookingsPerHomestay')} />
        </Field>

        <div className="md:col-span-2">
          <p className="field-label">Valid for</p>
          <Choice
            label="Valid for"
            value={form.stayType}
            onChange={set('stayType')}
            options={[{ value: 'all', label: 'Day and night' }, { value: 'day', label: 'Day only' }, { value: 'night', label: 'Night only' }]}
          />
          <p className="sub mt-1.5 max-w-prose">
            The discount comes off what guests pay at the homestay, never the online advance. If the advance already covers the
            whole stay, as it can for 1 guest, the coupon can&apos;t be used.
          </p>
        </div>

        <div className="md:col-span-2">
          <p className="field-label">Eligible homestays</p>
          <Choice
            label="Eligible homestays"
            value={form.appliesToAll ? 'all' : 'selected'}
            onChange={(v) => setForm((f) => ({ ...f, appliesToAll: v === 'all' }))}
            options={[{ value: 'all', label: 'All homestays' }, { value: 'selected', label: 'Selected only' }]}
          />
          {!form.appliesToAll && (
            <div className="mt-3 grid max-h-48 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-line p-1.5 md:grid-cols-2">
              {homestays.map((h) => (
                <label key={h._id} className="flex items-center gap-2 rounded px-2 py-2 text-sm hover:bg-wash-100 md:py-1">
                  <input type="checkbox" checked={form.homestayIds.includes(h._id)} onChange={() => toggleHomestay(h._id)} />
                  {h.title}
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="md:col-span-2">
          <Toggle checked={form.isActive} onChange={(v) => setForm((f) => ({ ...f, isActive: v }))} label="Active" />
        </div>

      </form>
    </Modal>
  );
}

function UsageModal({ id, onClose }) {
  const [c, setC] = useState(null);
  useEffect(() => {
    getCoupon(id).then((res) => setC(res.data)).catch(() => {});
  }, [id]);
  return (
    <Modal open title={c ? `Bookings that used ${c.code}` : 'Coupon usage'} onClose={onClose}>
      {!c && <p className="text-ink-500">Loading…</p>}
      {c && (
        <>
          <p className="text-ink-700">
            Used {c.usageCount} time{c.usageCount === 1 ? '' : 's'}, {inr(c.discountGiven)} off in total.
          </p>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {c.bookings.length === 0 && <li className="py-3 text-ink-500">No bookings have used this coupon yet.</li>}
            {c.bookings.map((b) => (
              <li key={b._id}>
                <Link to={`/bookings/${encodeURIComponent(b.bookingId)}`} className="row -mx-3 flex items-start justify-between gap-3 rounded px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="code">{b.bookingId}</span>
                    <span className="sub block">{b.guestName} at {b.homestay?.title}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-ink-900">−{inr(b.discountAmount)}</span>
                    <BookingStatus status={b.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
