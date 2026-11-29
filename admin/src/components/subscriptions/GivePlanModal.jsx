import { useEffect, useState } from 'react';
import { Modal, Field, Notice, FilterPills, SearchInput, Badge, useDebounced } from '../ui';
import { getPlanQuotes, grantSubscription, listOwners } from '../../api/adminApi';
import { inr, fmtDateTime } from '../../utils/format';

const LENGTHS = [
  { value: 1, label: '1 month' },
  { value: 3, label: '3 months' },
  { value: 6, label: '6 months' },
  { value: 12, label: '1 year' },
];

/**
 * Give (or extend) Pro for an owner after an offline payment (UPI / cash),
 * or for free with amount 0. Time is added after the owner's current end date.
 * Pass `owner` to skip the owner search.
 */
export default function GivePlanModal({ open, owner: fixedOwner, onClose, onDone }) {
  const [quotes, setQuotes] = useState([]);
  const [owner, setOwner] = useState(fixedOwner || null);
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q);
  const [results, setResults] = useState([]);
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setOwner(fixedOwner || null);
    setQ('');
    setNote('');
    setError('');
    setMonths(1);
    getPlanQuotes()
      .then((res) => setQuotes(res.data))
      .catch((err) => setError(err.message));
  }, [open, fixedOwner]);

  // Prefill the price for the chosen length (editable; 0 = free).
  useEffect(() => {
    const qt = quotes.find((x) => x.months === months);
    if (qt) setAmount(String(qt.amount));
  }, [months, quotes]);

  useEffect(() => {
    if (!open || fixedOwner || !debouncedQ.trim()) {
      setResults([]);
      return;
    }
    listOwners({ q: debouncedQ })
      .then((res) => setResults((res.data.items || res.data || []).slice(0, 8)))
      .catch(() => setResults([]));
  }, [debouncedQ, open, fixedOwner]);

  const quote = quotes.find((x) => x.months === months);

  const save = async () => {
    if (!owner) {
      setError('Choose an owner.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await grantSubscription({ ownerId: owner._id || owner.id, months, amount: amount === '' ? undefined : Number(amount), note });
      onDone?.(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Give Pro"
      onClose={onClose}
      footer={
        <>
          <button className="btn-secondary !px-4 !py-2" onClick={onClose}>Cancel</button>
          <button className="btn-primary !px-4 !py-2" disabled={saving || !owner} onClick={save}>
            {saving ? 'Activating…' : 'Activate Pro'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {fixedOwner ? (
          <OwnerLine owner={fixedOwner} />
        ) : owner ? (
          <div className="flex items-center justify-between gap-3">
            <OwnerLine owner={owner} />
            <button className="text-xs font-medium text-lake-700" onClick={() => setOwner(null)}>Change</button>
          </div>
        ) : (
          <div>
            <SearchInput value={q} onChange={setQ} placeholder="Search owner by name, email or phone" />
            {results.length > 0 && (
              <ul className="mt-2 divide-y divide-ink-500/10 rounded-xl border border-ink-500/10">
                {results.map((o) => (
                  <li key={o._id}>
                    <button className="w-full px-3 py-2 text-left hover:bg-lake-50" onClick={() => setOwner(o)}>
                      <OwnerLine owner={o} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <Field label="Length">
          <FilterPills value={months} onChange={setMonths} options={LENGTHS} />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Amount received (₹, GST incl.)" hint={quote ? `List price ${inr(quote.amount)}${quote.discountPercent ? ` (${quote.discountPercent}% off)` : ''}. 0 = free.` : ''}>
            <input className="input" type="number" min="0" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Note" hint="UPI reference, cash receipt, reason…">
            <input className="input" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>

        {owner?.plan === 'pro' && owner.planEndsAt && (
          <Notice tone="lake">Already Pro until {fmtDateTime(owner.planEndsAt)} — the new time is added after that.</Notice>
        )}
        {error && <Notice tone="red">{error}</Notice>}
      </div>
    </Modal>
  );
}

function OwnerLine({ owner }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-ink-900">
        {owner.fullName}
        {owner.plan === 'pro' && <span className="ml-2"><Badge tone="violet">Pro</Badge></span>}
      </p>
      <p className="truncate text-xs text-ink-500">{owner.email} · {owner.phone}</p>
    </div>
  );
}
