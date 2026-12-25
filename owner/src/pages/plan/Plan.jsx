import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import usePlan from '../../hooks/usePlan';
import { useAuth } from '../../context/AuthContext';
import { startSubscriptionCheckout, setListedHomestay } from '../../api/ownerApi';
import { inr, fmtDate } from '../../utils/format';
import { PageSkeleton } from '../../components/common/Skeleton';

// What each plan includes (kept in step with backend/services/subscriptionService.js).
// What each plan includes (kept in step with backend/services/subscriptionService.js).
export const BASIC_FEATURES = [
  'One homestay, listed on phumsang.in',
  'Calendar and day / night slot blocking',
  'Online bookings with PayU advance',
  'Manual (phone / walk-in) bookings',
  'Pricing, share link and QR code',
  'Booking history and notifications',
];

export const PRO_FEATURES = [
  { icon: 'holiday_village', label: 'Several homestays, managed in one portal' },
  { icon: 'group', label: 'Customers list' },
  { icon: 'bar_chart', label: 'Reports with Excel / PDF export' },
  { icon: 'trending_up', label: 'Featured first on phumsang.in and the map' },
  { icon: 'verified', label: 'Pro badge on your listings' },
];

const lengthLabel = (m) => (m === 12 ? '1 year' : `${m} month${m > 1 ? 's' : ''}`);

// PayU takes a plain form POST; build one and submit it.
function postToPayU(endpoint, params) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = endpoint;
  form.style.display = 'none';
  Object.entries(params).forEach(([name, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value ?? '';
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

const STATUS_LABEL = { active: 'Paid', failed: 'Failed', cancelled: 'Cancelled', pending_payment: 'Pending' };
const STATUS_TONE = {
  active: 'bg-green-100 text-green-700',
  failed: 'bg-red-100 text-red-600',
  cancelled: 'bg-gray-100 text-gray-600',
  pending_payment: 'bg-accent-100 text-accent-600',
};

export default function Plan() {
  const { data, error, refresh } = usePlan();
  const { refreshUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const result = params.get('result');

  // Back from PayU: refresh the plan on the account and this page.
  useEffect(() => {
    if (result === 'success') {
      refresh();
      refreshUser().catch(() => {});
    }
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <p className="page text-sm text-red-600">{error}</p>;
  if (!data) return <div className="page"><PageSkeleton /></div>;

  return (
    <div className="page">
      <PageHeader
        title="Plan & billing"
        description="Basic is free for one homestay. Pro is for owners with several homestays who want customers, reports and featured placement."
      />

      {result && (
        <div
          role="status"
          className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${
            result === 'success' ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <Icon name={result === 'success' ? 'check_circle' : 'error'} />
          <p className="flex-1">
            {result === 'success'
              ? 'Payment received — your Pro plan is active.'
              : 'The payment did not go through. You have not been charged; please try again.'}
          </p>
          <button type="button" onClick={() => setParams({}, { replace: true })} className="text-current opacity-70 hover:opacity-100" aria-label="Dismiss">
            <Icon name="close" />
          </button>
        </div>
      )}

      <PlanNotice plan={data} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <BasicCard plan={data} />
        <ProCard plan={data} />
      </div>

      <Listings plan={data} onChange={refresh} />
      <History history={data.history} />
    </div>
  );
}

// Expiry / grace / ended messages above the plan cards.
function PlanNotice({ plan }) {
  const tone = 'mt-6 flex items-start gap-3 rounded-xl border border-accent-400/40 bg-accent-50 p-4 text-sm text-accent-600';
  if (plan.isPro && plan.inGrace) {
    return (
      <div className={tone}>
        <Icon name="warning" />
        <p>
          <strong>Grace period.</strong> Your Pro plan ended on {fmtDate(plan.endsAt)}. Renew by {fmtDate(plan.graceEndsAt)} to
          keep every homestay listed — after that your account moves to Basic.
        </p>
      </div>
    );
  }
  if (plan.isPro && plan.daysLeft !== null && plan.daysLeft <= 7) {
    return (
      <div className={tone}>
        <Icon name="schedule" />
        <p>
          Your Pro plan ends in {plan.daysLeft} day{plan.daysLeft === 1 ? '' : 's'} ({fmtDate(plan.endsAt)}). Renew now — the new
          time is added after your current end date.
        </p>
      </div>
    );
  }
  if (!plan.isPro && plan.hadPro) {
    return (
      <div className="mt-6 flex items-start gap-3 rounded-xl bg-sand-100 p-4 text-sm text-ink-700">
        <Icon name="info" />
        <p>Your Pro plan has ended. Customers and Reports are view-only and one homestay is listed. Renew to turn everything back on.</p>
      </div>
    );
  }
  return null;
}

function CurrentChip({ children }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-bold text-green-700">
      <Icon name="check" size={14} />
      {children}
    </span>
  );
}

function BasicCard({ plan }) {
  const current = !plan.isPro;
  return (
    <section className={`card flex h-full flex-col p-6 ${current ? 'ring-2 ring-ink-900/10' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-sand-100 text-ink-700">
            <Icon name="cottage" size={24} />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-ink-900">Basic</h2>
            <p className="text-sm text-ink-500">For one homestay</p>
          </div>
        </div>
        {current && <CurrentChip>Current plan</CurrentChip>}
      </div>

      <p className="mt-5 flex items-baseline gap-1">
        <span className="font-display text-3xl font-extrabold tracking-tight text-ink-900">Free</span>
        <span className="text-sm text-ink-500">forever</span>
      </p>

      <ul className="mt-5 space-y-2.5 text-sm">
        {BASIC_FEATURES.map((f) => (
          <li key={f} className="flex items-start gap-2.5">
            <Icon name="check_circle" className="mt-px text-green-600" />
            <span className="text-ink-900">{f}</span>
          </li>
        ))}
        {PRO_FEATURES.map((f) => (
          <li key={f.label} className="flex items-start gap-2.5">
            <Icon name="lock" className="mt-px text-ink-300" />
            <span className="text-ink-500 line-through decoration-ink-300/60">{f.label}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        <div className="flex h-11 items-center justify-center rounded-lg border border-gray-200 text-sm font-semibold text-ink-500">
          {current ? 'Your current plan' : 'Included — used when Pro ends'}
        </div>
      </div>
    </section>
  );
}

function ProCard({ plan }) {
  const best = plan.quotes.reduce((a, q) => (q.discountPercent > a.discountPercent ? q : a), plan.quotes[0]);
  const lowest = plan.quotes.reduce((a, q) => (q.perMonth < a.perMonth ? q : a), plan.quotes[0]);
  const [months, setMonths] = useState(best ? best.months : 1);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const chosen = plan.quotes.find((q) => q.months === months);
  const current = plan.isPro;
  // Admins managing this portal grant Pro from the admin panel instead.
  const { user } = useAuth();
  const actingAdmin = !!user?.actingAdmin;

  const pay = async () => {
    setPaying(true);
    setError('');
    try {
      const res = await startSubscriptionCheckout(months);
      postToPayU(res.data.payuEndpoint, res.data.payuParams);
    } catch (err) {
      setError(err.message);
      setPaying(false);
    }
  };

  return (
    <section className="relative flex h-full flex-col rounded-xl border-2 border-brand bg-white p-6 shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-gradient-to-br from-[#e85d04] via-[#fb923c] to-[#f59e0b] text-white shadow-brand">
            <Icon name="workspace_premium" size={24} />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-ink-900">Pro</h2>
            <p className="text-sm text-ink-500">For several homestays</p>
          </div>
        </div>
        {current ? (
          <CurrentChip>{plan.inGrace ? 'Ended — grace' : `Until ${fmtDate(plan.endsAt, true)}`}</CurrentChip>
        ) : (
          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-brand">Recommended</span>
        )}
      </div>

      {lowest && (
        <p className="mt-5 flex flex-wrap items-baseline gap-x-1">
          <span className="text-sm text-ink-500">from</span>
          <span className="font-display text-3xl font-extrabold tracking-tight text-brand">{inr(Math.round(lowest.perMonth))}</span>
          <span className="text-sm text-ink-500">/month · GST included</span>
        </p>
      )}

      <p className="mt-5 text-sm font-semibold text-ink-900">Everything in Basic, plus:</p>
      <ul className="mt-3 space-y-2.5 text-sm">
        {PRO_FEATURES.map((f) => (
          <li key={f.label} className="flex items-start gap-2.5">
            <Icon name={f.icon} className="mt-px text-brand" />
            <span className="text-ink-900">{f.label}</span>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm font-semibold text-ink-900">{current ? 'Renew for' : 'Choose a length'}</p>
      <div className="mt-2 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Plan length">
        {plan.quotes.map((q) => {
          const active = q.months === months;
          return (
            <button
              key={q.months}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMonths(q.months)}
              className={`rounded-lg border-2 px-3 py-2.5 text-left transition-colors ${
                active ? 'border-brand bg-orange-50' : 'border-gray-200 bg-white hover:border-orange-200'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink-700">{lengthLabel(q.months)}</span>
                {q.discountPercent > 0 && (
                  <span className="rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-700">-{q.discountPercent}%</span>
                )}
              </span>
              <span className="mt-1 block font-display text-lg font-extrabold text-brand">{inr(q.amount)}</span>
              <span className="block text-[11px] text-ink-500">{inr(Math.round(q.perMonth))}/month</span>
            </button>
          );
        })}
      </div>

      {chosen && (
        <div className="mt-4 flex items-center justify-between rounded-lg bg-sand-100 px-4 py-3 text-sm">
          <span className="text-ink-700">
            Total for {lengthLabel(chosen.months)}
            <span className="block text-xs text-ink-500">
              Includes GST of {inr(chosen.gstAmount)}
              {chosen.savings > 0 && <span className="text-green-700"> · you save {inr(chosen.savings)}</span>}
            </span>
          </span>
          <span className="font-display text-xl font-extrabold text-ink-900">{inr(chosen.amount)}</span>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-auto pt-5">
        <button type="button" onClick={pay} disabled={actingAdmin || paying || !chosen || chosen.amount <= 0} className="btn-primary w-full">
          <Icon name="lock" />
          {paying ? 'Opening PayU…' : `${current ? 'Renew' : 'Upgrade'} — pay ${chosen ? inr(chosen.amount) : ''}`}
        </button>
        {actingAdmin && (
          <p className="mt-3 text-center text-xs font-medium text-amber-800">
            Only the owner can pay. Give or extend Pro from the admin panel.
          </p>
        )}
        <p className="mt-3 text-center text-xs text-ink-500">
          Prefer UPI or cash? Pay phumsang.in directly and we&apos;ll switch on Pro for you.{' '}
          <Link to="/support" className="link">
            Contact us
          </Link>
        </p>
      </div>
    </section>
  );
}

// Basic: pick the one listed homestay. Pro: everything is listed.
function Listings({ plan, onChange }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  if (plan.homestays.length < 2) return null;

  const makeListed = async (id) => {
    setBusy(id);
    setError('');
    try {
      await setListedHomestay(id);
      await onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="card mt-6 p-6">
      <h2 className="font-display text-lg font-bold text-ink-900">Your homestays on phumsang.in</h2>
      <p className="mt-1 text-sm text-ink-500">
        {plan.isPro
          ? 'All your homestays are listed while you are on Pro.'
          : 'Basic lists one homestay. Choose which one guests can see and book — or upgrade to list them all.'}
      </p>
      <ul className="mt-4 divide-y divide-line">
        {plan.homestays.map((h) => (
          <li key={h._id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">{h.title}</p>
              <p className={`text-xs ${h.listed ? 'text-green-700' : 'text-ink-500'}`}>
                {h.listed ? 'Listed on phumsang.in' : 'Not listed — Basic plan'}
              </p>
            </div>
            {!plan.isPro && !h.listed && (
              <button type="button" onClick={() => makeListed(h._id)} disabled={!!busy} className="btn-secondary h-9 px-3 text-xs">
                {busy === h._id ? 'Switching…' : 'List this one'}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </section>
  );
}

function History({ history }) {
  if (!history.length) return null;
  return (
    <section className="card mt-6 overflow-hidden">
      <div className="px-6 pt-6">
        <h2 className="font-display text-lg font-bold text-ink-900">Billing history</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="mt-4 w-full min-w-[640px]">
          <thead>
            <tr className="border-y border-line bg-sand-50">
              <th className="th">Date</th>
              <th className="th">Plan</th>
              <th className="th">Period</th>
              <th className="th">Method</th>
              <th className="th text-right">Amount</th>
              <th className="th">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-sm">
            {history.map((s) => (
              <tr key={s._id}>
                <td className="px-4 py-3 text-ink-700">{fmtDate(s.paidAt || s.createdAt)}</td>
                <td className="px-4 py-3 text-ink-900">
                  Pro · {s.months === 12 ? '1 year' : `${s.months} month${s.months > 1 ? 's' : ''}`}
                </td>
                <td className="px-4 py-3 text-ink-700">
                  {s.status === 'active' && s.startsAt ? `${fmtDate(s.startsAt, true)} – ${fmtDate(s.endsAt, true)}` : '—'}
                </td>
                <td className="px-4 py-3 text-ink-700">{s.source === 'online' ? 'Online (PayU)' : 'By phumsang.in'}</td>
                <td className="px-4 py-3 text-right font-medium text-ink-900">{inr(s.amount)}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${STATUS_TONE[s.status] || ''}`}>{STATUS_LABEL[s.status] || s.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
