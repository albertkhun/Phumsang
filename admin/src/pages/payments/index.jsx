import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listPayments, updatePayout, markRefunded } from '../../api/adminApi';
import { Page, SearchInput, Tabs, Toolbar, SelectFilter, DateRange, DataList, Status, Figures, Facts, Tally, Modal, KeepWhileClosing, Field, Notice, LoadMore, toast, useDebounced, useDirty } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import { inr, inr2, fmtDateTime, formatPhone } from '../../utils/format';
import { PAYMENT_STATUS, statusOf } from '../../utils/status';
import { downloadFile } from '../../utils/download';

const PaymentState = ({ p }) => {
  const s = statusOf(PAYMENT_STATUS, p.paymentStatus);
  return <Status tone={s.tone}>{s.label}</Status>;
};
const PayoutState = ({ p }) => <Status tone={p.payoutStatus === 'paid' ? 'ok' : 'warn'}>{p.payoutStatus === 'paid' ? 'Sent' : 'Due'}</Status>;
const hasPayoutRow = (p) => p.payoutStatus !== 'not_applicable';

// The totals cover every payment that matches, not just the rows loaded.
const fetchPayments = (params) => listPayments(params).then((res) => ({ data: res.data.items, extra: res.data.summary }));

export default function Payments() {
  const [params] = useSearchParams();
  const [paymentStatus, setPaymentStatus] = useState(params.get('payment') || 'all'); // set by the dashboard's to-do links
  const [payoutStatus, setPayoutStatus] = useState(params.get('payout') || 'all');
  const [q, setQ] = useState(params.get('q') || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const debouncedQ = useDebounced(q);
  const [exportError, setExportError] = useState('');
  const [selected, setSelected] = useState(null);
  const [exporting, setExporting] = useState('');

  const filters = useMemo(
    () => ({ paymentStatus, payoutStatus, q: debouncedQ, from, to }),
    [paymentStatus, payoutStatus, debouncedQ, from, to]
  );
  const { rows, extra: s, loading, loadingMore, error: loadError, hasMore, loadMore, reload } = usePagedList(fetchPayments, filters);
  const error = loadError || exportError;

  const exportAs = async (format) => {
    setExporting(format);
    setExportError('');
    try {
      await downloadFile('/admin/payments', { ...filters, format }, `phumsang-payments.${format}`);
    } catch (err) {
      setExportError(err.message || 'Export failed.');
    } finally {
      setExporting('');
    }
  };

  return (
    <Page
      title="Payments"
      subtitle="Advances paid through PayU, and what Phumsang owes each owner. Refunds are made in PayU and recorded here."
      actions={
        <>
          <button type="button" className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('xlsx')}>
            {exporting === 'xlsx' ? 'Exporting…' : 'Export to Excel'}
          </button>
          <button type="button" className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('pdf')}>
            {exporting === 'pdf' ? 'Exporting…' : 'Export to PDF'}
          </button>
        </>
      }
    >
      {s && s.refundDueCount > 0 && paymentStatus !== 'refund_due' && (
        <div className="mb-4">
          <Notice tone="bad">
            PayU collected {s.refundDueCount} payment{s.refundDueCount === 1 ? '' : 's'} ({inr(s.refundDue)}) for bookings that could not be
            confirmed. Refund {s.refundDueCount === 1 ? 'it' : 'them'} in the PayU dashboard, then record it here.{' '}
            <button type="button" className="link !font-semibold !text-bad !decoration-current" onClick={() => setPaymentStatus('refund_due')}>
              Show refunds due
            </button>
          </Notice>
        </div>
      )}
      {s && (
        <div className="mb-4">
          <Figures
            items={[
              { label: 'Advance collected', value: inr(s.collected), hint: `${s.paidCount} payments` },
              { label: 'Platform fees, incl. GST', value: inr2(s.platformFees) },
              { label: 'Payouts to send', value: inr2(s.payoutsPending), hint: `${s.payoutsPendingCount} bookings` },
              { label: 'Payouts sent', value: inr2(s.payoutsPaid) },
              { label: 'Not completed', value: s.pendingCount + s.failedCount, hint: `${s.pendingCount} pending, ${s.failedCount} failed` },
            ]}
          />
        </div>
      )}

      <Tabs
        label="Payment"
        value={paymentStatus}
        onChange={setPaymentStatus}
        options={[
          { value: 'all', label: 'All' },
          { value: 'paid', label: 'Paid' },
          { value: 'pending', label: 'Pending' },
          { value: 'failed', label: 'Failed' },
          { value: 'refund_due', label: 'Refund due' },
          { value: 'refunded', label: 'Refunded' },
        ]}
      />
      <Toolbar
        search={<SearchInput value={q} onChange={setQ} placeholder="Booking ID, PayU ID, guest or homestay" />}
        active={[payoutStatus !== 'all', from || to].filter(Boolean).length}
      >
        <SelectFilter
          label="Payout"
          value={payoutStatus}
          onChange={setPayoutStatus}
          options={[{ value: 'all', label: 'Any' }, { value: 'pending', label: 'Due' }, { value: 'paid', label: 'Sent' }]}
        />
        <DateRange label="Date" from={from} to={to} onFrom={setFrom} onTo={setTo} />
      </Toolbar>

      <DataList
        rows={rows}
        loading={loading}
        error={error}
        emptyTitle="No payments found"
        onRowClick={(p) => setSelected(p)}
        columns={[
          { key: 'id', header: 'Booking', render: (p) => <><p className="code">{p.bookingId}</p><p className="sub whitespace-nowrap">{fmtDateTime(p.createdAt)}</p></> },
          { key: 'who', header: 'Guest', render: (p) => <span className="text-ink-900">{p.customer}</span> },
          { key: 'homestay', header: 'Homestay', render: (p) => <><p>{p.homestay}</p><p className="sub">{p.owner}</p></> },
          { key: 'payment', header: 'Payment', render: (p) => <><PaymentState p={p} /><p className="font-mono text-xs text-ink-500">{p.payuMihpayid || p.payuTxnId}</p></> },
          { key: 'amount', header: 'Advance', num: true, render: (p) => <span className="text-ink-900">{inr(p.amount)}</span> },
          { key: 'payout', header: 'Owner payout', num: true, render: (p) => (hasPayoutRow(p) ? <span className="text-ink-900">{inr2(p.ownerPayout)}</span> : null) },
          { key: 'payoutStatus', header: 'Payout', render: (p) => (hasPayoutRow(p) ? <PayoutState p={p} /> : null) },
        ]}
        card={(p) => (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate font-medium text-ink-900">{p.customer}</p>
              <p className="shrink-0"><span className="font-medium text-ink-900">{inr(p.amount)}</span> <PaymentState p={p} /></p>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate text-ink-700">{p.homestay}</p>
              {hasPayoutRow(p) && <p className="shrink-0 text-ink-700">Payout {inr2(p.ownerPayout)} <PayoutState p={p} /></p>}
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <span className="font-mono text-xs text-ink-500">{p.bookingId}</span>
              <span className="sub">{fmtDateTime(p.createdAt)}</span>
            </div>
          </>
        )}
      />
      <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />

      <KeepWhileClosing>
        {selected && (
          <PaymentModal
            p={selected}
            onClose={() => setSelected(null)}
            onSaved={(message) => {
              setSelected(null);
              toast(message);
              reload();
            }}
          />
        )}
      </KeepWhileClosing>
    </Page>
  );
}

const todayLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function PaymentModal({ p, onClose, onSaved }) {
  const [method, setMethod] = useState(p.payoutMethod || 'upi');
  const [reference, setReference] = useState(p.payoutReference || '');
  const [paidAt, setPaidAt] = useState(p.payoutPaidAt ? p.payoutPaidAt.slice(0, 10) : todayLocal());
  const [note, setNote] = useState(p.payoutNote || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (status) => {
    setSaving(true);
    setError('');
    try {
      await updatePayout(p.bookingId, status === 'paid' ? { status, method, reference, paidAt, note } : { status });
      onSaved(status === 'paid' ? 'Payout recorded' : 'Payout marked as not sent');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const dirty = useDirty({ method, reference, paidAt, note });
  const hasPayout = p.paymentStatus === 'paid' && hasPayoutRow(p);
  const sent = p.payoutStatus === 'paid';

  return (
    <Modal open title={`Payment for ${p.bookingId}`} onClose={onClose} dirty={dirty} busy={saving}>
      <Facts
        items={[
          ['Payment', <PaymentState key="s" p={p} />],
          ['Guest', `${p.customer}, ${formatPhone(p.phone)}`],
          ['Homestay', `${p.homestay} (${p.owner})`],
          p.payuTxnId && ['PayU transaction', <span key="t" className="code">{p.payuTxnId}</span>],
          p.payuMihpayid && ['PayU reference', <><span className="code">{p.payuMihpayid}</span>{p.payuMode ? ` ${p.payuMode}` : ''}</>],
          p.paymentStatus === 'refunded' && p.refundedAt && ['Refunded', `${fmtDateTime(p.refundedAt)}${p.refundReference ? `, ref ${p.refundReference}` : ''}`],
        ]}
      />
      <Link className="link mt-2 inline-block" to={`/bookings/${encodeURIComponent(p.bookingId)}`}>Open booking</Link>

      <div className="mt-5">
        <Tally
          rows={[
            { label: 'Advance paid online', value: inr(p.amount), total: !hasPayout },
            hasPayout && { label: 'Platform fee, incl. GST', value: `−${inr2(p.platformFee)}` },
            hasPayout && p.discountAmount > 0 && {
              label: `Coupon ${p.couponCode || ''}`,
              note: p.discountFundedBy === 'platform' ? 'Paid for by Phumsang, so added to the payout' : 'Paid for by the owner, so not added',
              value: p.discountFundedBy === 'platform' ? `+${inr(p.discountAmount)}` : inr(0),
            },
            hasPayout && { label: 'Payout to owner', value: inr2(p.ownerPayout), total: true },
          ]}
        />
      </div>

      {p.canRecordRefund && <RefundForm p={p} onSaved={onSaved} />}

      {hasPayout && (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-base font-semibold text-ink-900">{sent ? 'Payout sent' : 'Record the payout'}</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Method">
              <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Date sent">
              <input type="date" className="input" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
            </Field>
            <Field label="UTR or transaction ID (optional)" className="col-span-2">
              <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
            <Field label="Note (optional)" className="col-span-2">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={saving} onClick={() => save('paid')}>
              {saving ? 'Saving…' : sent ? 'Update payout' : 'Mark payout as sent'}
            </button>
            {sent && (
              <button type="button" className="btn-secondary" disabled={saving} onClick={() => save('pending')}>
                Mark as not sent
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

// Record a refund already made in the PayU dashboard.
function RefundForm({ p, onSaved }) {
  const [reference, setReference] = useState('');
  const [refundedAt, setRefundedAt] = useState(todayLocal());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await markRefunded(p.bookingId, { reference, refundedAt });
      onSaved('Refund recorded');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="text-base font-semibold text-ink-900">Record the refund</h3>
      <p className="mt-1 text-ink-700">
        {p.paymentStatus === 'refund_due'
          ? 'PayU collected this advance but the booking could not be confirmed. Refund it in the PayU dashboard first.'
          : 'This paid booking was cancelled. If you refunded the advance in PayU, record it here.'}
        {' '}Recording a refund cancels any pending owner payout.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Refund date">
          <input type="date" className="input" value={refundedAt} onChange={(e) => setRefundedAt(e.target.value)} />
        </Field>
        <Field label="PayU reference (optional)">
          <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
      </div>
      {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
      <button type="button" className="btn-primary mt-4" disabled={saving} onClick={save}>
        {saving ? 'Saving…' : 'Mark as refunded'}
      </button>
    </div>
  );
}
