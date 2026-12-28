import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getOwner, setUserStatus, listSubscriptions, cancelSubscription } from '../../api/adminApi';
import MessageComposer from '../../components/booking/MessageComposer';
import { Badge, StatCard, Notice, FilterPills, BackLink } from '../../components/ui';
import BookingHistory from '../people/BookingHistory';
import GivePlanModal from '../../components/subscriptions/GivePlanModal';
import ManagePortalButton from '../../components/owners/ManagePortalButton';
import SendAccountLink from '../../components/owners/SendAccountLink';
import { inr, fmtDateTime, fmtShortDate, formatPhone } from '../../utils/format';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

export default function OwnerDetails() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('all');

  const load = useCallback(() => {
    getOwner(id).then((res) => setO(res.data)).catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const toggle = async () => {
    try {
      await setUserStatus(id, !o.isActive);
      load();
    } catch (err) {
      setError(err.message);
    }
  };
  const [subs, setSubs] = useState([]);
  const [giving, setGiving] = useState(false);
  const loadSubs = useCallback(() => {
    listSubscriptions({ ownerId: id })
      .then((res) => setSubs(res.data.subscriptions))
      .catch(() => setSubs([]));
  }, [id]);
  useEffect(loadSubs, [loadSubs]);
  const cancelSub = async (s) => {
    if (!window.confirm('Cancel this subscription? The Pro end date is recalculated.')) return;
    try {
      const res = await cancelSubscription(s._id);
      setNotice(res.message);
      load();
      loadSubs();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!o) return <div className="page">{error ? <Notice tone="red">{error}</Notice> : <PageSkeleton />}</div>;
  const live = o.bookings.filter((b) => ['confirmed', 'completed'].includes(b.status));
  const offline = o.bookings.filter((b) => b.source === 'offline');
  const shown = tab === 'offline' ? offline : tab === 'online' ? o.bookings.filter((b) => b.source === 'online') : o.bookings;

  return (
    <div className="page">
      <BackLink to="/owners">All owners</BackLink>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 md:text-[28px]">{o.fullName}</h1>
          <p className="text-sm text-ink-500">{[o.email, formatPhone(o.phone)].filter(Boolean).join(' · ')}</p>
          <p className="text-xs text-ink-500">Owner since {fmtDateTime(o.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={o.isActive ? 'green' : 'red'}>{o.isActive ? 'Active' : 'Deactivated'}</Badge>
          {o.claimed === false && <Badge tone="amber">Not claimed yet</Badge>}
          <button className="btn-secondary" onClick={toggle}>{o.isActive ? 'Deactivate account' : 'Activate account'}</button>
          <ManagePortalButton owner={o} onError={setError} />
        </div>
      </div>
      {notice && <div className="mt-3"><Notice tone="green">{notice}</Notice></div>}
      {error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Homestays" value={o.homestays.length} tone="ink" />
        <StatCard label="Bookings" value={live.length} />
        <StatCard label="Offline bookings" value={offline.length} tone="amber" />
        <StatCard label="Booking value" value={inr(live.reduce((s, b) => s + b.totalAmount - (b.discountAmount || 0), 0))} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          <section className="card p-5">
            <h2 className="font-semibold text-lg text-ink-900">Homestays</h2>
            <div className="mt-2 divide-y divide-line">
              {o.homestays.length === 0 && <p className="py-3 text-sm text-ink-500">No homestay added yet.</p>}
              {o.homestays.map((h) => (
                <Link key={h._id} to={`/homestays/${h._id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-sand-50">
                  <div className="flex items-center gap-3">
                    {h.coverImage?.url && <img src={cldUrl(h.coverImage.url, 120)} loading="lazy" decoding="async" alt="" className="h-10 w-14 rounded-md object-cover" />}
                    <div>
                      <p className="text-sm font-medium text-ink-900">{h.title}</p>
                      <p className="text-xs text-ink-500">{h.address}</p>
                    </div>
                  </div>
                  {h.pausedForPlan ? (
                    <Badge tone="amber">Not listed (Basic)</Badge>
                  ) : (
                    <Badge tone={h.status === 'active' ? 'green' : 'ink'}>{h.status}</Badge>
                  )}
                </Link>
              ))}
            </div>
          </section>
          <div>
            <FilterPills value={tab} onChange={setTab} options={[{ value: 'all', label: 'All bookings' }, { value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }]} />
            <div className="mt-3">
              <BookingHistory bookings={shown} showCustomer title={tab === 'offline' ? 'Offline bookings' : 'Booking history'} />
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-lg text-ink-900">Plan</h2>
              <Badge tone={o.plan === 'pro' ? 'violet' : 'ink'}>{o.plan === 'pro' ? 'Pro' : 'Basic'}</Badge>
            </div>
            <p className="mt-1 text-xs text-ink-500">
              {o.plan === 'pro' && o.planEndsAt
                ? new Date(o.planEndsAt) > new Date()
                  ? `Pro until ${fmtDateTime(o.planEndsAt)}.`
                  : `Pro ended ${fmtDateTime(o.planEndsAt)} — in the grace period.`
                : 'Basic: one homestay listed, no Customers or Reports.'}
            </p>
            <button className="btn-primary mt-3 w-full !py-2" onClick={() => setGiving(true)}>
              {o.plan === 'pro' ? 'Extend Pro' : 'Give Pro'}
            </button>
            {subs.length > 0 && (
              <ul className="mt-4 divide-y divide-line text-xs">
                {subs.map((s) => (
                  <li key={s._id} className="flex items-start justify-between gap-2 py-2">
                    <div>
                      <p className="font-medium text-ink-900">
                        {s.months === 12 ? '1 year' : `${s.months} mo`} · {inr(s.amount)} · {s.source === 'online' ? 'PayU' : 'Admin'}
                      </p>
                      <p className="text-ink-500">
                        {s.status === 'active' && s.startsAt ? `${fmtShortDate(s.startsAt)} – ${fmtShortDate(s.endsAt)}` : fmtDateTime(s.createdAt)}
                        {s.note ? ` · ${s.note}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge tone={{ active: 'green', pending_payment: 'amber', failed: 'red', cancelled: 'ink' }[s.status]}>
                        {s.status === 'pending_payment' ? 'Pending' : s.status}
                      </Badge>
                      {s.status === 'active' && (
                        <button className="text-red-600 hover:underline" onClick={() => cancelSub(s)}>Cancel</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {o.application && (
            <section className="card p-5 text-sm">
              <h2 className="font-semibold text-lg text-ink-900">Partner application</h2>
              <p className="mt-1 text-ink-700">{[o.application.homestayName, o.application.location].filter(Boolean).join(' · ')}</p>
              <p className="text-xs text-ink-500">Approved {fmtDateTime(o.application.reviewedAt)}</p>
              <Link className="mt-2 inline-block text-xs font-medium text-lake-700" to={`/applications?open=${o.application._id}`}>Open application</Link>
            </section>
          )}
          {o.claimed === false && o.application ? (
            <SendAccountLink application={o.application} />
          ) : (
            <MessageComposer title="Sign-in link → owner" name={o.fullName} phone={o.welcomeMessage.phone} template={o.welcomeMessage.text} />
          )}
        </aside>
      </div>
      <GivePlanModal
        open={giving}
        owner={o}
        onClose={() => setGiving(false)}
        onDone={(res) => {
          setGiving(false);
          setNotice(res.message);
          load();
          loadSubs();
        }}
      />
    </div>
  );
}
