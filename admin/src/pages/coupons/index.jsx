import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listCoupons, getCoupon, createCoupon, updateCoupon, setCouponStatus, listHomestayOptions } from '../../api/adminApi';
import { Page, DataList, Badge, Modal, Field, Toggle, Notice, FilterPills } from '../../components/ui';
import Icon from '../../components/common/Icon';
import { inr, fmtShortDate, toLocalInput } from '../../utils/format';

// Who bears the discount in the owner payout. (The old "depends on plan"
// option is gone; plans no longer affect coupons.)
const FUNDING = {
  platform: 'Phumsang-funded',
  owner: 'Owner-funded',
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

const VALUE_LABEL = { fixed: 'Discount (₹)', percent: 'Discount (%)', per_person: 'Discount per person (₹)' };
// "2 guests, 1 night: ₹100 off"
const perPersonExample = ({ value, stayType }) =>
  Number(value) > 0
    ? `2 guests, 1 ${stayType === 'day' ? 'day' : 'night'}: ${inr(Number(value) * 2)} off`
    : "Taken off each guest's price, for every day or night booked.";

const validity = (c) => {
  const now = new Date();
  if (!c.isActive) return { tone: 'ink', label: 'Inactive' };
  if (c.startsAt && new Date(c.startsAt) > now) return { tone: 'violet', label: 'Scheduled' };
  if (c.endsAt && new Date(c.endsAt) < now) return { tone: 'red', label: 'Expired' };
  if (c.totalUsageLimit && c.usageCount >= c.totalUsageLimit) return { tone: 'amber', label: 'Used up' };
  return { tone: 'green', label: 'Active' };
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

  const toggle = async (c) => {
    try {
      await setCouponStatus(c._id, !c.isActive);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const shown = rows.filter((c) => filter === 'all' || validity(c).label.toLowerCase() === filter);

  return (
    <Page
      title="Coupons"
      subtitle="Checkout codes. The discount comes off the balance paid at the homestay, never the online advance."
      actions={<button className="btn-primary" onClick={() => setEditing({})}><Icon name="add" />New coupon</button>}
    >
      <FilterPills value={filter} onChange={setFilter} options={['all', 'active', 'scheduled', 'expired', 'inactive']} />
      <div className="mt-4">
        <DataList
          rows={shown}
          loading={loading}
          error={error}
          emptyTitle="No coupons yet"
          emptySubtitle="Create codes like PHUMSANG200OFF or DIWALI20."
          onRowClick={(c) => setEditing(c)}
          columns={[
            { key: 'code', header: 'Code', render: (c) => <><p className="font-mono font-semibold text-ink-900">{c.code}</p><p className="text-xs text-ink-500">{c.description}</p></> },
            { key: 'discount', header: 'Discount', render: (c) => <><p>{discountText(c)}</p>{c.minBookingAmount > 0 && <p className="text-xs text-ink-500">min {inr(c.minBookingAmount)}</p>}</> },
            { key: 'for', header: 'Valid for', render: (c) => <><p>{stayText(c)}</p><p className="text-xs text-ink-500">{homestaysText(c)}</p></> },
            { key: 'funded', header: 'Funded by', render: (c) => (c.fundedBy === 'platform' ? 'Phumsang' : 'Owner') },
            { key: 'valid', header: 'Valid', render: (c) => <span className="text-xs">{c.startsAt ? fmtShortDate(c.startsAt) : 'Now'} → {c.endsAt ? fmtShortDate(c.endsAt) : 'No expiry'}</span> },
            {
              key: 'usage',
              header: 'Used',
              render: (c) => (
                <button className="text-left text-lake-700" onClick={(e) => { e.stopPropagation(); setUsageId(c._id); }}>
                  {c.usageCount}{c.totalUsageLimit ? ` / ${c.totalUsageLimit}` : ''}
                  <span className="block text-xs text-ink-500">{inr(c.discountGiven)} given</span>
                </button>
              ),
            },
            { key: 'status', header: 'Status', render: (c) => { const v = validity(c); return <Badge tone={v.tone}>{v.label}</Badge>; } },
            {
              key: 'toggle',
              header: '',
              render: (c) => (
                <span onClick={(e) => e.stopPropagation()}>
                  <Toggle checked={c.isActive} onChange={() => toggle(c)} />
                </span>
              ),
            },
          ]}
          card={(c) => {
            const v = validity(c);
            return (
              <>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-mono font-semibold text-ink-900">{c.code}</p>
                  <Badge tone={v.tone}>{v.label}</Badge>
                </div>
                <p className="text-sm text-ink-700">{discountText(c)} · {c.fundedBy === 'platform' ? 'Phumsang' : 'Owner'}</p>
                <p className="text-xs text-ink-500">{stayText(c)} · {homestaysText(c)}</p>
                <div className="mt-2 flex items-center justify-between">
                  <button className="text-xs text-lake-700" onClick={(e) => { e.stopPropagation(); setUsageId(c._id); }}>
                    Used {c.usageCount}{c.totalUsageLimit ? ` / ${c.totalUsageLimit}` : ''} times
                  </button>
                  <span onClick={(e) => e.stopPropagation()}><Toggle checked={c.isActive} onChange={() => toggle(c)} /></span>
                </div>
              </>
            );
          }}
        />
      </div>

      {editing && <CouponForm coupon={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {usageId && <UsageModal id={usageId} onClose={() => setUsageId(null)} />}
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
    <Modal open title={isNew ? 'New coupon' : `Edit ${coupon.code}`} onClose={onClose} wide>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Coupon code" hint="Letters, numbers, - or _ (e.g. PHUMSANG200OFF)">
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
        <Field label="Minimum booking amount (₹)" hint="Booking total must be at least this.">
          <input className="input" type="number" min="0" value={form.minBookingAmount} onChange={set('minBookingAmount')} />
        </Field>

        <Field label="Who funds the discount" className="md:col-span-2" hint="Phumsang-funded discounts are added to the owner's payout; owner-funded ones are not.">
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

        <Field label="Total usage limit" hint="Empty = unlimited">
          <input className="input" type="number" min="1" value={form.totalUsageLimit} onChange={set('totalUsageLimit')} />
        </Field>
        <Field label="Uses per customer" hint="Counted by account, or by phone for guests">
          <input className="input" type="number" min="1" value={form.perCustomerLimit} onChange={set('perCustomerLimit')} />
        </Field>
        <Field label="Only a homestay's first N online bookings" hint="e.g. 3 for the launch offer. Empty = no limit." className="md:col-span-2">
          <input className="input" type="number" min="1" value={form.firstBookingsPerHomestay} onChange={set('firstBookingsPerHomestay')} />
        </Field>

        <div className="md:col-span-2">
          <p className="mb-2 text-sm font-medium text-ink-700">Valid for</p>
          <FilterPills
            label="Valid for"
            value={form.stayType}
            onChange={set('stayType')}
            options={[{ value: 'all', label: 'Day and night' }, { value: 'day', label: 'Day only' }, { value: 'night', label: 'Night only' }]}
          />
          <p className="mt-2 text-xs text-ink-500">
            The discount comes off what guests pay at the homestay, never the online advance. If the advance already covers the
            whole stay, as it can for 1 guest, the coupon can&apos;t be used.
          </p>
        </div>

        <div className="md:col-span-2">
          <p className="mb-2 text-sm font-medium text-ink-700">Eligible homestays</p>
          <FilterPills
            value={form.appliesToAll ? 'all' : 'selected'}
            onChange={(v) => setForm((f) => ({ ...f, appliesToAll: v === 'all' }))}
            options={[{ value: 'all', label: 'All homestays' }, { value: 'selected', label: 'Selected only' }]}
          />
          {!form.appliesToAll && (
            <div className="mt-3 grid max-h-48 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-line p-2 md:grid-cols-2">
              {homestays.map((h) => (
                <label key={h._id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-sand-100">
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

        {error && <div className="md:col-span-2"><Notice tone="red">{error}</Notice></div>}
        <div className="flex gap-2 md:col-span-2">
          <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create coupon' : 'Save changes'}</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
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
    <Modal open title={c ? `${c.code} usage` : 'Coupon usage'} onClose={onClose} wide>
      {!c && <p className="text-sm text-ink-500">Loading…</p>}
      {c && (
        <>
          <p className="text-sm text-ink-700">
            Used <strong>{c.usageCount}</strong> times · <strong>{inr(c.discountGiven)}</strong> discount given
          </p>
          <div className="mt-3 divide-y divide-line">
            {c.bookings.length === 0 && <p className="py-4 text-sm text-ink-500">No bookings have used this coupon yet.</p>}
            {c.bookings.map((b) => (
              <Link key={b._id} to={`/bookings/${encodeURIComponent(b.bookingId)}`} className="flex justify-between gap-3 py-2.5 text-sm hover:bg-sand-50">
                <span>
                  <span className="font-mono font-medium text-ink-900">{b.bookingId}</span>
                  <span className="block text-xs text-ink-500">{b.guestName} · {b.homestay?.title} · {b.status}</span>
                </span>
                <span className="text-right">−{inr(b.discountAmount)}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
