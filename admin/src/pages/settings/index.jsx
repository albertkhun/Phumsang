import { useEffect, useState } from 'react';
import { getSettings, updateSettings, updateAdminProfile, changeAdminPassword } from '../../api/adminApi';
import { useAuth } from '../../context/AuthContext';
import { Page, Field, Notice } from '../../components/ui';
import { inr2 } from '../../utils/format';
import PushAlertsToggle from '../../components/notifications/PushAlertsToggle';
import { PageSkeleton } from '../../components/common/Skeleton';
import StayTimesCard from './StayTimesCard';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function Settings() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getSettings().then((res) => setS(res.data)).catch((err) => setError(err.message));
  }, []);

  return (
    <Page title="Settings" subtitle="Booking rules, fees, check-in times, contact details and your account.">
      {error && <Notice tone="red">{error}</Notice>}
      {!s && !error && <PageSkeleton />}
      {s && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="flex flex-col gap-6">
            <PlatformForm initial={s} />
            <StayTimesCard initial={s.stayTimes} />
          </div>
          <div className="flex flex-col gap-6">
            <PushAlertsToggle />
            <ProPlanForm initial={s} />
            <ProfileForm />
            <PasswordForm />
          </div>
        </div>
      )}
    </Page>
  );
}

function PlatformForm({ initial }) {
  const keys = ['advancePerSlot', 'platformFeeFixed', 'platformFeePercent', 'gstPercent', 'bookingWindowDays', 'contactPhone', 'contactEmail', 'contactWhatsapp'];
  const [form, setForm] = useState(Object.fromEntries(keys.map((k) => [k, initial[k] ?? ''])));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const advance = Number(form.advancePerSlot) || 0;
  const base = (Number(form.platformFeeFixed) || 0) + (advance * (Number(form.platformFeePercent) || 0)) / 100;
  const fee = round2(base);
  const gst = round2((base * (Number(form.gstPercent) || 0)) / 100);
  const payout = Math.max(round2(advance - fee - gst), 0);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await updateSettings(form);
      setMsg({ tone: 'green', text: 'Settings saved. New bookings use them immediately.' });
    } catch (err) {
      setMsg({ tone: 'red', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card flex flex-col gap-4 p-5">
      <h2 className="font-semibold text-lg text-ink-900">Booking & payments</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Advance per slot (₹)" hint="Paid online through PayU for each day/night slot.">
          <input className="input" type="number" min="1" value={form.advancePerSlot} onChange={set('advancePerSlot')} />
        </Field>
        <Field label="Booking window (days)" hint="How far ahead guests can book.">
          <input className="input" type="number" min="1" max="1095" value={form.bookingWindowDays} onChange={set('bookingWindowDays')} />
        </Field>
      </div>

      <div className="rounded-xl bg-sand-100 p-4">
        <p className="text-sm font-semibold text-ink-900">Platform fee on the online advance</p>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Field label="Fixed (₹)"><input className="input" type="number" min="0" step="any" value={form.platformFeeFixed} onChange={set('platformFeeFixed')} /></Field>
          <Field label="% of advance"><input className="input" type="number" min="0" max="100" step="any" value={form.platformFeePercent} onChange={set('platformFeePercent')} /></Field>
          <Field label="GST %"><input className="input" type="number" min="0" max="100" step="any" value={form.gstPercent} onChange={set('gstPercent')} /></Field>
        </div>
        <div className="mt-3 rounded-lg bg-white p-3 text-sm text-ink-700">
          <p className="font-medium text-ink-900">Example: one slot, advance {inr2(advance)}</p>
          <p className="mt-1">Fee {inr2(fee)} + GST {inr2(gst)} = <strong>{inr2(fee + gst)}</strong> kept by Phumsang</p>
          <p>Owner payout <strong>{inr2(payout)}</strong> (plus the discount when Phumsang funds a coupon)</p>
        </div>
      </div>

      <h2 className="mt-2 font-semibold text-lg text-ink-900">Platform contact</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Phone"><input className="input" value={form.contactPhone} onChange={set('contactPhone')} placeholder="+91…" /></Field>
        <Field label="WhatsApp"><input className="input" value={form.contactWhatsapp} onChange={set('contactWhatsapp')} placeholder="+91…" /></Field>
        <Field label="Email"><input className="input" type="email" value={form.contactEmail} onChange={set('contactEmail')} /></Field>
      </div>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  );
}

// Owner Pro plan prices: monthly price (GST included) and discounts for
// 3 / 6 / 12 months, plus the grace period after a plan ends.
function ProPlanForm({ initial }) {
  const keys = ['proMonthlyPrice', 'proDiscount3m', 'proDiscount6m', 'proDiscount12m', 'planGraceDays'];
  const [form, setForm] = useState(Object.fromEntries(keys.map((k) => [k, initial[k] ?? ''])));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const price = Number(form.proMonthlyPrice) || 0;
  const rows = [
    { months: 1, d: 0 },
    { months: 3, d: Number(form.proDiscount3m) || 0 },
    { months: 6, d: Number(form.proDiscount6m) || 0 },
    { months: 12, d: Number(form.proDiscount12m) || 0 },
  ].map((r) => ({ ...r, amount: Math.round(price * r.months * (1 - r.d / 100)) }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await updateSettings(form);
      setMsg({ tone: 'green', text: 'Pro plan prices saved. The owner portal shows them right away.' });
    } catch (err) {
      setMsg({ tone: 'red', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card flex flex-col gap-4 p-5">
      <h2 className="font-semibold text-lg text-ink-900">Owner Pro plan</h2>
      <p className="-mt-2 text-sm text-ink-500">Prices include GST. Pro lists every homestay and adds customers, reports and featured placement.</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Monthly price (₹, GST incl.)">
          <input className="input" type="number" min="0" step="1" value={form.proMonthlyPrice} onChange={set('proMonthlyPrice')} />
        </Field>
        <Field label="Grace period (days)" hint="Pro stays on this long after it ends.">
          <input className="input" type="number" min="0" max="60" step="1" value={form.planGraceDays} onChange={set('planGraceDays')} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="3 months, % off"><input className="input" type="number" min="0" max="90" step="any" value={form.proDiscount3m} onChange={set('proDiscount3m')} /></Field>
        <Field label="6 months, % off"><input className="input" type="number" min="0" max="90" step="any" value={form.proDiscount6m} onChange={set('proDiscount6m')} /></Field>
        <Field label="1 year, % off"><input className="input" type="number" min="0" max="90" step="any" value={form.proDiscount12m} onChange={set('proDiscount12m')} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-sand-100 p-3 text-sm md:grid-cols-4">
        {rows.map((r) => (
          <div key={r.months} className="rounded-lg bg-white p-3">
            <p className="text-xs text-ink-500">{r.months === 12 ? '1 year' : `${r.months} month${r.months > 1 ? 's' : ''}`}</p>
            <p className="font-semibold text-ink-900">₹{r.amount.toLocaleString('en-IN')}</p>
            <p className="text-xs text-ink-500">{r.d ? `${r.d}% off` : 'full price'}</p>
          </div>
        ))}
      </div>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Pro prices'}</button></div>
    </form>
  );
}

function ProfileForm() {
  const { user, login } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [msg, setMsg] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await updateAdminProfile({ fullName, phone });
      login(localStorage.getItem('stayloktak_admin_token'), { ...user, ...res.data });
      setMsg({ tone: 'green', text: 'Profile updated.' });
    } catch (err) {
      setMsg({ tone: 'red', text: err.message });
    }
  };
  return (
    <form onSubmit={save} className="card flex flex-col gap-4 p-5">
      <h2 className="font-semibold text-lg text-ink-900">Your profile</h2>
      <p className="-mt-2 text-sm text-ink-500">{user?.email}</p>
      <Field label="Full name"><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
      <Field label="Phone"><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" /></Field>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div><button className="btn-primary">Save profile</button></div>
    </form>
  );
}

function PasswordForm() {
  const { user } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      await changeAdminPassword(form);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMsg({ tone: 'green', text: 'Password changed.' });
    } catch (err) {
      setMsg({ tone: 'red', text: err.message });
    }
  };
  const hasPassword = user?.hasPassword !== false;
  return (
    <form onSubmit={save} className="card flex flex-col gap-4 p-5">
      <h2 className="font-semibold text-lg text-ink-900">{hasPassword ? 'Change password' : 'Set a password'}</h2>
      {hasPassword && (
        <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} /></Field>
      )}
      <Field label="New password" hint="At least 8 characters."><input className="input" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} /></Field>
      <Field label="Confirm new password"><input className="input" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} /></Field>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div><button className="btn-primary">{hasPassword ? 'Change password' : 'Set password'}</button></div>
    </form>
  );
}
