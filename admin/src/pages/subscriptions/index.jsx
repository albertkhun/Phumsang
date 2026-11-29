import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSubscriptions, cancelSubscription } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, StatCard, Notice, useDebounced } from '../../components/ui';
import GivePlanModal from '../../components/subscriptions/GivePlanModal';
import { inr, fmtDateTime, fmtShortDate } from '../../utils/format';

const statusTone = { active: 'green', pending_payment: 'amber', failed: 'red', cancelled: 'ink' };
const statusLabel = { active: 'Active', pending_payment: 'Pending payment', failed: 'Failed', cancelled: 'Cancelled' };
const lengthLabel = (m) => (m === 12 ? '1 year' : `${m} month${m > 1 ? 's' : ''}`);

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
  const [notice, setNotice] = useState('');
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
    if (!window.confirm(`Cancel ${lengthLabel(s.months)} of Pro for ${s.owner?.fullName}? Their end date is recalculated.`)) return;
    try {
      const res = await cancelSubscription(s._id);
      setNotice(res.message);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const t = data.totals;
  return (
    <Page
      title="Owner Plans"
      subtitle="Pro subscriptions bought online with PayU or given by an admin after an offline payment."
      actions={
        <button className="btn-primary !px-4 !py-2" onClick={() => setGiving(true)}>
          Give Pro
        </button>
      }
    >
      {notice && <div className="mb-4"><Notice tone="green">{notice}</Notice></div>}
      {t && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <StatCard label="Owners on Pro" value={t.proOwners} tone="green" />
          <StatCard label="Plan revenue this month" value={inr(t.revenueThisMonth)} />
          <StatCard label="Grace period" value={`${t.graceDays} days`} tone="ink" hint="Change in Platform Settings" />
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Owner name, email or phone" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterPills
            value={state}
            onChange={setState}
            options={[
              { value: 'all', label: 'All owners' },
              { value: 'active', label: 'Pro now' },
              { value: 'expiring', label: 'Ending in 7 days' },
              { value: 'grace', label: 'In grace period' },
              { value: 'expired', label: 'Expired' },
            ]}
          />
          <FilterPills
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Any status' },
              { value: 'active', label: 'Paid' },
              { value: 'pending_payment', label: 'Pending' },
              { value: 'failed', label: 'Failed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      <div className="mt-4">
        <DataList
          rows={data.subscriptions}
          loading={loading}
          error={error}
          emptyTitle="No subscriptions yet"
          emptySubtitle="Owners appear here once they buy Pro or you give it to them."
          columns={[
            {
              key: 'owner',
              header: 'Owner',
              render: (s) => (
                <>
                  <Link to={`/owners/${s.owner?._id}`} className="font-semibold text-lake-700">{s.owner?.fullName}</Link>
                  <p className="text-xs text-ink-500">
                    {s.owner?.plan === 'pro' ? `Pro until ${fmtShortDate(s.owner.planEndsAt)}` : 'Basic now'}
                  </p>
                </>
              ),
            },
            { key: 'plan', header: 'Plan', render: (s) => <>Pro · {lengthLabel(s.months)}</> },
            {
              key: 'period',
              header: 'Period',
              render: (s) => (s.status === 'active' && s.startsAt ? `${fmtShortDate(s.startsAt)} – ${fmtShortDate(s.endsAt)}` : '—'),
            },
            {
              key: 'amount',
              header: 'Amount',
              render: (s) => (
                <>
                  <p className="font-semibold text-ink-900">{inr(s.amount)}</p>
                  <p className="text-xs text-ink-500">{s.source === 'online' ? `PayU ${s.payuMihpayid || s.payuTxnId || ''}` : `By ${s.createdBy?.fullName || 'admin'}`}</p>
                </>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (s) => (
                <>
                  <Badge tone={statusTone[s.status]}>{statusLabel[s.status] || s.status}</Badge>
                  <p className="mt-1 text-xs text-ink-500">{fmtDateTime(s.paidAt || s.createdAt)}</p>
                </>
              ),
            },
            {
              key: 'actions',
              header: '',
              render: (s) =>
                s.status === 'active' ? (
                  <button className="text-xs font-medium text-red-600 hover:underline" onClick={() => cancel(s)}>Cancel</button>
                ) : null,
            },
          ]}
          card={(s) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <Link to={`/owners/${s.owner?._id}`} className="font-semibold text-lake-700">{s.owner?.fullName}</Link>
                <Badge tone={statusTone[s.status]}>{statusLabel[s.status] || s.status}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-900">Pro · {lengthLabel(s.months)} · {inr(s.amount)}</p>
              <p className="text-xs text-ink-500">
                {s.status === 'active' && s.startsAt ? `${fmtShortDate(s.startsAt)} – ${fmtShortDate(s.endsAt)}` : fmtDateTime(s.createdAt)} ·{' '}
                {s.source === 'online' ? 'PayU' : 'By admin'}
              </p>
              {s.status === 'active' && (
                <button className="mt-2 text-xs font-medium text-red-600" onClick={() => cancel(s)}>Cancel</button>
              )}
            </>
          )}
        />
      </div>

      <GivePlanModal
        open={giving}
        onClose={() => setGiving(false)}
        onDone={(res) => {
          setGiving(false);
          setNotice(res.message);
          load();
        }}
      />
    </Page>
  );
}
