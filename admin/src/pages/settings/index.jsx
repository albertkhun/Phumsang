import { useEffect, useState } from 'react';
import { getSettings, updateSettings, updateAdminProfile, changeAdminPassword } from '../../api/adminApi';
import { useAuth } from '../../context/AuthContext';
import { Page, Field, Notice, Tally } from '../../components/ui';
import { inr, inr2 } from '../../utils/format';
import PushAlertsToggle from '../../components/notifications/PushAlertsToggle';
import { CardSkeleton } from '../../components/common/Skeleton';
import SettingsGroup from './SettingsGroup';
import StayTimesForm from './StayTimesForm';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function Settings() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getSettings().then((res) => setS(res.data)).catch((err) => setError(err.message));
  }, []);

  return (
    <Page title="Settings">
      {error && <Notice tone="bad">{error}</Notice>}
      {!s && !error && <CardSkeleton />}
      {s && (
        <div className="flex max-w-5xl flex-col gap-4 md:gap-5">
          <PlatformForm initial={s} />
          <StayTimesForm initial={s.stayTimes} />
          <ProPlanForm initial={s} />
          <SettingsGroup title="Alerts on this device" note="System notifications for new bookings and applications.">
            <PushAlertsToggle />
          </SettingsGroup>
          <ProfileForm />
          <PasswordForm />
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
      setMsg({ tone: 'ok', text: 'Settings saved. New bookings use them immediately.' });
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save}>
      <SettingsGroup title="Booking and fees" note="New bookings use these straight away. Bookings already made keep their amounts.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Advance per slot (₹)" hint="Paid online for each day or night booked.">
            <input className="input" type="number" min="1" value={form.advancePerSlot} onChange={set('advancePerSlot')} />
          </Field>
          <Field label="Booking window (days)" hint="How far ahead guests can book.">
            <input className="input" type="number" min="1" max="1095" value={form.bookingWindowDays} onChange={set('bookingWindowDays')} />
          </Field>
        </div>
        <div className="grid grid-cols-3 items-end gap-4">
          <Field label="Fixed fee (₹)"><input className="input" type="number" min="0" step="any" value={form.platformFeeFixed} onChange={set('platformFeeFixed')} /></Field>
          <Field label="Fee, % of advance"><input className="input" type="number" min="0" max="100" step="any" value={form.platformFeePercent} onChange={set('platformFeePercent')} /></Field>
          <Field label="GST on fee, %"><input className="input" type="number" min="0" max="100" step="any" value={form.gstPercent} onChange={set('gstPercent')} /></Field>
        </div>
        <div className="max-w-sm rounded-lg bg-wash-50 p-4">
          <p className="field-label">With these numbers, one slot works out as</p>
          <Tally
            rows={[
              { label: 'Advance', value: inr2(advance) },
              { label: 'Platform fee', value: `−${inr2(fee)}` },
              { label: 'GST on the fee', value: `−${inr2(gst)}` },
              { label: 'Payout to owner', value: inr2(payout), total: true },
            ]}
          />
          <p className="sub mt-1">When Phumsang pays for a coupon, its discount is added to the payout.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Field label="Contact phone"><input className="input" value={form.contactPhone} onChange={set('contactPhone')} placeholder="+91" /></Field>
          <Field label="Contact WhatsApp"><input className="input" value={form.contactWhatsapp} onChange={set('contactWhatsapp')} placeholder="+91" /></Field>
          <Field label="Contact email"><input className="input" type="email" value={form.contactEmail} onChange={set('contactEmail')} /></Field>
        </div>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save booking settings'}</button></div>
      </SettingsGroup>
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
      setMsg({ tone: 'ok', text: 'Pro plan prices saved. The owner portal shows them right away.' });
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save}>
      <SettingsGroup title="Owner Pro plan" note="Pro lists every homestay an owner has, and adds customers, reports and featured placement. Prices include GST.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Price per month (₹)">
            <input className="input" type="number" min="0" step="1" value={form.proMonthlyPrice} onChange={set('proMonthlyPrice')} />
          </Field>
          <Field label="Grace period (days)" hint="Pro stays on this long after it ends.">
            <input className="input" type="number" min="0" max="60" step="1" value={form.planGraceDays} onChange={set('planGraceDays')} />
          </Field>
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-ink-500">
              <th scope="col" className="py-2 font-medium">Length</th>
              <th scope="col" className="w-28 py-2 font-medium">Discount, %</th>
              <th scope="col" className="py-2 text-right font-medium">Owner pays</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.months} className="border-b border-line">
                <th scope="row" className="py-1.5 font-normal text-ink-900">{r.months === 12 ? '1 year' : `${r.months} month${r.months > 1 ? 's' : ''}`}</th>
                <td className="py-1.5">
                  {r.months === 1 ? (
                    <span className="text-ink-500">None</span>
                  ) : (
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max="90"
                      step="any"
                      aria-label={`Discount for ${r.months} months, percent`}
                      value={form[`proDiscount${r.months}m`]}
                      onChange={set(`proDiscount${r.months}m`)}
                    />
                  )}
                </td>
                <td className="py-1.5 text-right font-medium text-ink-900">{inr(r.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Pro prices'}</button></div>
      </SettingsGroup>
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
      setMsg({ tone: 'ok', text: 'Profile updated.' });
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message });
    }
  };
  return (
    <form onSubmit={save}>
      <SettingsGroup title="Your profile" note={user?.email}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name"><input className="input" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
          <Field label="Phone"><input className="input" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" /></Field>
        </div>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div><button className="btn-primary">Save profile</button></div>
      </SettingsGroup>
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
      setMsg({ tone: 'ok', text: 'Password changed.' });
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message });
    }
  };
  const hasPassword = user?.hasPassword !== false;
  return (
    <form onSubmit={save}>
      <SettingsGroup title={hasPassword ? 'Change password' : 'Set a password'} note="At least 8 characters.">
        <div className="flex max-w-xs flex-col gap-4">
          {hasPassword && (
            <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} /></Field>
          )}
          <Field label="New password"><input className="input" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} /></Field>
          <Field label="New password again"><input className="input" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} /></Field>
        </div>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div><button className="btn-primary">{hasPassword ? 'Change password' : 'Set password'}</button></div>
      </SettingsGroup>
    </form>
  );
}
