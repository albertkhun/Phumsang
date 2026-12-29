import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listPayments, updatePayout, markRefunded } from '../../api/adminApi';
import { Page, SearchInput, FilterPills, DataList, Badge, StatCard, Modal, Field, Notice, LoadMore, useDebounced } from '../../components/ui';
import usePagedList from '../../hooks/usePagedList';
import Icon from '../../components/common/Icon';
import { inr, inr2, fmtDateTime, titleCase } from '../../utils/format';
import { downloadFile } from '../../utils/download';

const paymentTone = { paid: 'green', pending: 'amber', failed: 'red', cancelled: 'red', refunded: 'violet', refund_due: 'red' };
const payoutTone = { paid: 'green', pending: 'amber', not_applicable: 'ink' };

// The totals cover every payment that matches, not just the rows loaded.
const fetchPayments = (params) => listPayments(params).then((res) => ({ data: res.data.items, extra: res.data.summary }));

export default function Payments() {
  const [params] = useSearchParams();
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [payoutStatus, setPayoutStatus] = useState('all');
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
      subtitle="Advances collected through PayU and payouts to owners. Refunds are done in PayU."
      actions={
        <>
          <button className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('xlsx')}>
            <Icon name="table_view" />
            {exporting === 'xlsx' ? 'Exporting' : 'Excel'}
          </button>
          <button className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('pdf')}>
            <Icon name="picture_as_pdf" />
            {exporting === 'pdf' ? 'Exporting' : 'PDF'}
          </button>
        </>
      }
    >
      {s && s.refundDueCount > 0 && paymentStatus !== 'refund_due' && (
        <div className="mb-4">
          <Notice tone="red">
            {s.refundDueCount} payment{s.refundDueCount === 1 ? '' : 's'} ({inr(s.refundDue)}) were collected by PayU but the booking could not be
            confirmed. Refund them in the PayU dashboard, then record each refund here.{' '}
            <button type="button" className="font-semibold underline" onClick={() => setPaymentStatus('refund_due')}>
              Show refunds due
            </button>
          </Notice>
        </div>
      )}
      {s && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Advance collected" value={inr(s.collected)} tone="green" hint={`${s.paidCount} successful payments`} />
          <StatCard label="Platform fees (incl. GST)" value={inr2(s.platformFees)} />
          <StatCard label="Payouts to send" value={inr2(s.payoutsPending)} tone="amber" hint={`${s.payoutsPendingCount} bookings`} />
          <StatCard label="Payouts sent" value={inr2(s.payoutsPaid)} tone="ink" hint={`${s.pendingCount} pending · ${s.failedCount} failed payments`} />
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Search booking ID, PayU ID, guest or homestay" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterPills
            value={paymentStatus}
            onChange={setPaymentStatus}
            options={[
              { value: 'all', label: 'All payments' },
              { value: 'paid', label: 'Successful' },
              { value: 'pending', label: 'Pending' },
              { value: 'failed', label: 'Failed' },
              { value: 'refund_due', label: 'Refund due' },
              { value: 'refunded', label: 'Refunded' },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterPills
              value={payoutStatus}
              onChange={setPayoutStatus}
              options={[
                { value: 'all', label: 'Any payout' },
                { value: 'pending', label: 'Payout due' },
                { value: 'paid', label: 'Payout sent' },
              ]}
            />
            <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-ink-300 px-2 py-1.5 text-sm" />
            <input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-ink-300 px-2 py-1.5 text-sm" />
          </div>
        </div>
      </div>

      <div className="mt-4">
        <DataList
          rows={rows}
          loading={loading}
          error={error}
          emptyTitle="No payments found"
          onRowClick={(p) => setSelected(p)}
          columns={[
            { key: 'id', header: 'Booking · date', render: (p) => <><p className="font-mono font-medium text-ink-900">{p.bookingId}</p><p className="text-xs text-ink-500">{fmtDateTime(p.createdAt)}</p></> },
            { key: 'who', header: 'Customer · homestay', render: (p) => <><p className="text-ink-900">{p.customer}</p><p className="text-xs text-ink-500">{p.homestay} · {p.owner}</p></> },
            { key: 'amount', header: 'Amount', render: (p) => <span className="font-semibold text-ink-900">{inr(p.amount)}</span> },
            { key: 'payment', header: 'Payment', render: (p) => <><Badge tone={paymentTone[p.paymentStatus]}>{titleCase(p.paymentStatus)}</Badge><p className="mt-1 text-xs text-ink-500">{p.payuMihpayid || p.payuTxnId}</p></> },
            { key: 'payout', header: 'Owner payout', render: (p) => p.payoutStatus === 'not_applicable' ? <span className="text-xs text-ink-500">—</span> : <><p className="text-ink-900">{inr2(p.ownerPayout)}</p><Badge tone={payoutTone[p.payoutStatus]}>{p.payoutStatus === 'paid' ? 'Sent' : 'Due'}</Badge></> },
          ]}
          card={(p) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="meta text-ink-700">{p.bookingId}</p>
                <Badge tone={paymentTone[p.paymentStatus]}>{titleCase(p.paymentStatus)}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-900">{p.customer} · {p.homestay}</p>
              <p className="text-xs text-ink-500">{fmtDateTime(p.createdAt)}</p>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="font-semibold">{inr(p.amount)}</span>
                {p.payoutStatus !== 'not_applicable' && (
                  <span>Payout {inr2(p.ownerPayout)} <Badge tone={payoutTone[p.payoutStatus]}>{p.payoutStatus === 'paid' ? 'Sent' : 'Due'}</Badge></span>
                )}
              </div>
            </>
          )}
        />
        <LoadMore hasMore={hasMore && !loading} loading={loadingMore} onClick={loadMore} />
      </div>

      {selected && <PaymentModal p={selected} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); reload(); }} />}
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
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const hasPayout = p.paymentStatus === 'paid' && p.payoutStatus !== 'not_applicable';
  const Line = ({ k, v, strong }) => (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-ink-500">{k}</span>
      <span className={strong ? 'font-semibold text-ink-900' : 'text-ink-900'}>{v}</span>
    </div>
  );

  return (
    <Modal open title={`Payment · ${p.bookingId}`} onClose={onClose}>
      <div className="divide-y divide-line">
        <Line k="Customer" v={`${p.customer} · ${p.phone}`} />
        <Line k="Homestay · owner" v={`${p.homestay} · ${p.owner}`} />
        <Line k="Payment" v={<Badge tone={paymentTone[p.paymentStatus]}>{titleCase(p.paymentStatus)}</Badge>} />
        {p.payuTxnId && <Line k="PayU transaction" v={p.payuTxnId} />}
        {p.payuMihpayid && <Line k="PayU reference" v={`${p.payuMihpayid}${p.payuMode ? ` · ${p.payuMode}` : ''}`} />}
        <Line k="Advance paid online" v={inr(p.amount)} strong />
        {p.paymentStatus === 'refunded' && p.refundedAt && (
          <Line k="Refunded" v={`${fmtDateTime(p.refundedAt)}${p.refundReference ? ` · ${p.refundReference}` : ''}`} />
        )}
        {hasPayout && (
          <>
            <Line k="Platform fee (incl. GST)" v={`−${inr2(p.platformFee)}`} />
            {p.discountAmount > 0 && (
              <Line
                k={`Coupon ${p.couponCode || ''} (${p.discountFundedBy === 'platform' ? 'Phumsang-funded' : 'owner-funded'})`}
                v={p.discountFundedBy === 'platform' ? `+${inr(p.discountAmount)}` : 'not added'}
              />
            )}
            <Line k="Payout to owner" v={inr2(p.ownerPayout)} strong />
          </>
        )}
      </div>
      <p className="mt-2 text-right text-xs">
        <Link className="text-lake-700" to={`/bookings/${encodeURIComponent(p.bookingId)}`}>Open booking</Link>
      </p>

      {p.canRecordRefund && <RefundForm p={p} onSaved={onSaved} />}

      {hasPayout && (
        <div className="mt-4 rounded-xl bg-sand-100 p-4">
          <p className="text-sm font-semibold text-ink-900">
            {p.payoutStatus === 'paid' ? 'Payout sent' : 'Record the payout to the owner'}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Method">
              <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Date">
              <input type="date" className="input" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
            </Field>
            <Field label="Reference (UTR / txn ID)" className="col-span-2">
              <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
            </Field>
            <Field label="Note" className="col-span-2">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
            </Field>
          </div>
          {error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary" disabled={saving} onClick={() => save('paid')}>
              {saving ? 'Saving…' : p.payoutStatus === 'paid' ? 'Update payout' : 'Mark payout as sent'}
            </button>
            {p.payoutStatus === 'paid' && (
              <button className="btn-secondary" disabled={saving} onClick={() => save('pending')}>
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
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl bg-sand-100 p-4">
      <p className="text-sm font-semibold text-ink-900">Record refund</p>
      <p className="mt-1 text-xs text-ink-500">
        {p.paymentStatus === 'refund_due'
          ? 'PayU collected this advance but the booking could not be confirmed. Refund it in the PayU dashboard first.'
          : 'This paid booking was cancelled. If you refunded the advance in PayU, record it here.'}
        {' '}Recording a refund cancels any pending owner payout.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Refund date">
          <input type="date" className="input" value={refundedAt} onChange={(e) => setRefundedAt(e.target.value)} />
        </Field>
        <Field label="PayU refund reference">
          <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
        </Field>
      </div>
      {error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}
      <div className="mt-4">
        <button className="btn-primary" disabled={saving} onClick={save}>
          {saving ? 'Saving…' : 'Mark as refunded'}
        </button>
      </div>
    </div>
  );
}
