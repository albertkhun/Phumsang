import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getOwner, setUserStatus, listSubscriptions, cancelSubscription } from '../../api/adminApi';
import MessageComposer from '../../components/booking/MessageComposer';
import { Page, Section, Figures, Notice, Choice, Status, Tag, toast, useAsk } from '../../components/ui';
import { payable } from '../../components/booking/bookingColumns';
import BookingHistory from '../people/BookingHistory';
import GivePlanModal from '../../components/subscriptions/GivePlanModal';
import ManagePortalButton from '../../components/owners/ManagePortalButton';
import SendAccountLink from '../../components/owners/SendAccountLink';
import { inr, fmtDateTime, fmtShortDate, formatPhone } from '../../utils/format';
import { LISTING_STATUS, PLAN_STATUS, statusOf } from '../../utils/status';
import { CardSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

const back = { to: '/owners', label: 'All owners' };

const planText = (o) => {
  if (o.plan !== 'pro' || !o.planEndsAt) return 'One homestay listed, no Customers or Reports.';
  return new Date(o.planEndsAt) > new Date()
    ? `Until ${fmtDateTime(o.planEndsAt)}.`
    : `Ended ${fmtDateTime(o.planEndsAt)}. Now in the grace period.`;
};

export default function OwnerDetails() {
  const { id } = useParams();
  const shownId = useRef(id);
  shownId.current = id;
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const ask = useAsk();
  const [tab, setTab] = useState('all');

  const load = useCallback(() => {
    getOwner(id).then((res) => setO(res.data)).catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const setActive = async (isActive, undo) => {
    try {
      await setUserStatus(id, isActive);
      if (shownId.current === id) load(); // Undo can come after moving on
      toast(isActive ? 'Account activated' : 'Account deactivated', { undo });
    } catch (err) {
      toast(err.message, { error: true });
    }
  };
  const toggle = () => setActive(!o.isActive, () => setActive(o.isActive));
  const [subs, setSubs] = useState([]);
  const [giving, setGiving] = useState(false);
  const loadSubs = useCallback(() => {
    listSubscriptions({ ownerId: id })
      .then((res) => setSubs(res.data.subscriptions))
      .catch(() => setSubs([]));
  }, [id]);
  useEffect(loadSubs, [loadSubs]);
  const cancelSub = async (s) => {
    const sure = await ask({
      title: 'Cancel this subscription?',
      body: `The Pro end date of ${o.fullName} is recalculated.`,
      action: 'Cancel subscription',
      keep: 'Keep it',
    });
    if (!sure) return;
    try {
      const res = await cancelSubscription(s._id);
      toast(res.message);
      load();
      loadSubs();
    } catch (err) {
      toast(err.message, { error: true });
    }
  };

  if (!o) return <Page title="Owner" back={back}>{error ? <Notice tone="bad">{error}</Notice> : <CardSkeleton />}</Page>;
  const live = o.bookings.filter((b) => ['confirmed', 'completed'].includes(b.status));
  const offline = o.bookings.filter((b) => b.source === 'offline');
  const shown = tab === 'all' ? o.bookings : o.bookings.filter((b) => b.source === tab);

  return (
    <Page
      back={back}
      title={o.fullName}
      aside={
        <>
          <Status tone={o.isActive ? 'ok' : 'bad'}>{o.isActive ? 'Active' : 'Deactivated'}</Status>
          {o.claimed === false && <Status tone="warn">Not claimed yet</Status>}
        </>
      }
      subtitle={
        <>
          <p>{[o.email, formatPhone(o.phone)].filter(Boolean).join(', ')}</p>
          <p>Owner since {fmtShortDate(o.createdAt)}</p>
        </>
      }
      actions={
        <>
          <button type="button" className="btn-secondary" onClick={toggle}>{o.isActive ? 'Deactivate account' : 'Activate account'}</button>
          <ManagePortalButton owner={o} onError={setError} className="btn-primary" />
        </>
      }
    >
      <div className="flex flex-col gap-4 md:gap-5">
        {error && <Notice tone="bad">{error}</Notice>}

        <Figures
          items={[
            { label: 'Homestays', value: o.homestays.length },
            { label: 'Bookings', value: live.length },
            { label: 'Offline bookings', value: offline.length },
            { label: 'Booking value', value: inr(live.reduce((s, b) => s + payable(b), 0)) },
          ]}
        />

        <div className="grid grid-cols-1 items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            <Section flush title="Homestays">
              {o.homestays.length === 0 && <p className="px-4 pb-5 text-ink-500 md:px-5">No homestay added yet.</p>}
              <ul className="divide-y divide-line border-t border-line">
                {o.homestays.map((h) => {
                  const s = statusOf(LISTING_STATUS, h.status);
                  return (
                    <li key={h._id}>
                      <Link to={`/homestays/${h._id}`} className="row flex items-center gap-3 px-4 py-2.5 md:px-5">
                        {h.coverImage?.url && <img src={cldUrl(h.coverImage.url, 120)} loading="lazy" decoding="async" alt="" className="h-9 w-12 rounded object-cover" />}
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-ink-900">{h.title}</span>
                          <span className="sub block">{h.address}</span>
                        </span>
                        {h.pausedForPlan ? <Status tone="warn">Not listed (Basic plan)</Status> : <Status tone={s.tone}>{s.label}</Status>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Section>
            <BookingHistory
              bookings={shown}
              showCustomer
              actions={<Choice label="Source" value={tab} onChange={setTab} options={['all', 'online', 'offline']} />}
            />
          </div>

          <aside className="flex min-w-0 flex-col gap-4 md:gap-5">
            <Section
              title="Plan"
              actions={<button type="button" className="btn-row" onClick={() => setGiving(true)}>{o.plan === 'pro' ? 'Extend Pro' : 'Give Pro'}</button>}
            >
              <p className="text-ink-700">
                <span className="font-semibold text-ink-900">{o.plan === 'pro' ? 'Pro' : 'Basic'}.</span> {planText(o)}
              </p>
              {subs.length > 0 && (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {subs.map((s) => {
                    const st = statusOf(PLAN_STATUS, s.status);
                    return (
                      <li key={s._id} className="flex items-start justify-between gap-3 py-2">
                        <div>
                          <p className="text-ink-900">
                            {s.months === 12 ? '1 year' : `${s.months} month${s.months > 1 ? 's' : ''}`}, {inr(s.amount)}
                            {s.source !== 'online' && <span className="ml-2"><Tag>By admin</Tag></span>}
                          </p>
                          <p className="sub">
                            {s.status === 'active' && s.startsAt ? `${fmtShortDate(s.startsAt)} – ${fmtShortDate(s.endsAt)}` : fmtDateTime(s.createdAt)}
                          </p>
                          {s.note && <p className="sub">{s.note}</p>}
                        </div>
                        <div className="shrink-0 text-right">
                          <Status tone={st.tone}>{st.label}</Status>
                          {s.status === 'active' && (
                            <button type="button" className="mt-0.5 block w-full min-h-[44px] text-right text-xs text-ink-500 underline underline-offset-2 hover:text-bad md:min-h-[24px]" onClick={() => cancelSub(s)}>
                              Cancel
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
            {o.application && (
              <Section title="Partner application" actions={<Link className="link" to={`/applications?open=${o.application._id}`}>Open</Link>}>
                <p className="text-ink-900">{[o.application.homestayName, o.application.location].filter(Boolean).join(', ')}</p>
                <p className="sub">Approved {fmtDateTime(o.application.reviewedAt)}</p>
              </Section>
            )}
            {o.claimed === false && o.application ? (
              <SendAccountLink application={o.application} />
            ) : (
              <Section title="Message">
                <div>
                  <MessageComposer title="Sign-in link" name={o.fullName} phone={o.welcomeMessage.phone} template={o.welcomeMessage.text} />
                </div>
              </Section>
            )}
          </aside>
        </div>
      </div>
      <GivePlanModal
        open={giving}
        owner={o}
        onClose={() => setGiving(false)}
        onDone={(res) => {
          setGiving(false);
          toast(res.message);
          load();
          loadSubs();
        }}
      />
    </Page>
  );
}
