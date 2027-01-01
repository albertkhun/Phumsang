import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSubscriptions, cancelSubscription } from '../../api/adminApi';
import { Page, SearchInput, Tabs, Toolbar, SelectFilter, DataList, Status, Tag, Figures, toast, useAsk, useDebounced } from '../../components/ui';
import GivePlanModal from '../../components/subscriptions/GivePlanModal';
import { inr, fmtDateTime, fmtShortDate } from '../../utils/format';
import { PLAN_STATUS, statusOf } from '../../utils/status';

const lengthLabel = (m) => (m === 12 ? '1 year' : `${m} month${m > 1 ? 's' : ''}`);
const PlanStatus = ({ s }) => {
  const st = statusOf(PLAN_STATUS, s.status);
  return <Status tone={st.tone}>{st.label}</Status>;
};
const period = (s) => (s.status === 'active' && s.startsAt ? `${fmtShortDate(s.startsAt)} – ${fmtShortDate(s.endsAt)}` : null);

// Owner Pro plans: who is on Pro until when, payments (PayU or offline) and
// admin grants. "Give Pro" activates or extends a plan after an offline
// payment, or for free.
export default function Subscriptions() {
  const [state, setState] = useState('all');
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [data, setData] = useState({ subscriptions: [], totals: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const ask = useAsk();
  const [giving, setGiving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    listSubscriptions({
      state: state === 'all' ? undefined : state,
      status: status === 'all' ? undefined : status,
      q: debouncedQ,
    })
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [state, status, debouncedQ]);
  useEffect(load, [load]);

  const cancel = async (s) => {
    const sure = await ask({
      title: `Cancel ${lengthLabel(s.months)} of Pro?`,
      body: `The Pro end date of ${s.owner?.fullName} is recalculated.`,
      action: 'Cancel plan',
      keep: 'Keep it',
    });
    if (!sure) return;
    try {
      const res = await cancelSubscription(s._id);
      toast(res.message);
      load();
    } catch (err) {
      toast(err.message, { error: true });
    }
  };

  const cancelButton = (s) =>
    s.status === 'active' && (
      <button type="button" className="btn-row-danger" aria-label={`Cancel Pro for ${s.owner?.fullName}`} onClick={() => cancel(s)}>
        Cancel
      </button>
    );

  const t = data.totals;
  return (
    <Page
      title="Owner plans"
      subtitle="Pro plans paid through PayU, or given by an admin after an offline payment."
      actions={
        <button type="button" className="btn-primary" onClick={() => setGiving(true)}>
          Give Pro
        </button>
      }
    >
      {t && (
        <div className="mb-4">
          <Figures
            items={[
              { label: 'Owners on Pro', value: t.proOwners },
              { label: 'Plan income this month', value: inr(t.revenueThisMonth) },
              { label: 'Grace period', value: `${t.graceDays} days`, hint: 'Set in Settings' },
            ]}
          />
        </div>
      )}

      <Tabs
        label="Owners"
        value={state}
        onChange={setState}
        options={[
          { value: 'all', label: 'All' },
          { value: 'active', label: 'On Pro now' },
          { value: 'expiring', label: 'Ending in 7 days' },
          { value: 'grace', label: 'In grace period' },
          { value: 'expired', label: 'Expired' },
        ]}
      />
      <Toolbar
        search={<SearchInput value={q} onChange={setQ} placeholder="Owner name, email or phone" />}
        active={status !== 'all' ? 1 : 0}
      >
        <SelectFilter
          label="Payment"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'Any' },
            { value: 'active', label: 'Paid' },
            { value: 'pending_payment', label: 'Pending' },
            { value: 'failed', label: 'Failed' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
      </Toolbar>

      <DataList
        rows={data.subscriptions}
        loading={loading}
        error={error}
        emptyTitle="No plans found"
        emptySubtitle="Owners appear here once they buy Pro or you give it to them."
        columns={[
          {
            key: 'owner',
            header: 'Owner',
            render: (s) => (
              <>
                <Link to={`/owners/${s.owner?._id}`} className="link">{s.owner?.fullName}</Link>
                <p className="sub">{s.owner?.plan === 'pro' ? `Pro until ${fmtShortDate(s.owner.planEndsAt)}` : 'On Basic now'}</p>
              </>
            ),
          },
          { key: 'length', header: 'Length', className: 'whitespace-nowrap', render: (s) => lengthLabel(s.months) },
          { key: 'period', header: 'Period', className: 'whitespace-nowrap', render: period },
          { key: 'amount', header: 'Amount', num: true, render: (s) => <span className="text-ink-900">{inr(s.amount)}</span> },
          {
            key: 'source',
            header: 'Paid through',
            render: (s) =>
              s.source === 'online' ? (
                <>PayU <span className="font-mono text-xs text-ink-500">{s.payuMihpayid || s.payuTxnId}</span></>
              ) : (
                `Admin (${s.createdBy?.fullName || 'unknown'})`
              ),
          },
          { key: 'status', header: 'Status', render: (s) => <><PlanStatus s={s} /><p className="sub whitespace-nowrap">{fmtDateTime(s.paidAt || s.createdAt)}</p></> },
          { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: cancelButton },
        ]}
        card={(s) => (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <Link to={`/owners/${s.owner?._id}`} className="link">{s.owner?.fullName}</Link>
              <PlanStatus s={s} />
            </div>
            <p className="mt-0.5 text-ink-900">
              {lengthLabel(s.months)}, {inr(s.amount)} {s.source !== 'online' && <Tag>By admin</Tag>}
            </p>
            <div className="flex items-center justify-between gap-3">
              <p className="sub">{period(s) || fmtDateTime(s.createdAt)}</p>
              {cancelButton(s)}
            </div>
          </>
        )}
      />

      <GivePlanModal
        open={giving}
        onClose={() => setGiving(false)}
        onDone={(res) => {
          setGiving(false);
          toast(res.message);
          load();
        }}
      />
    </Page>
  );
}
