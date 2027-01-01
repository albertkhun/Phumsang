import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyHomestays, getHomestayDiscounts, setDiscountActive, deleteDiscount, getPlatformDiscounts } from '../../api/ownerApi';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { inr } from '../../utils/format';
import DiscountCard, { SlotPrice } from './DiscountCard';
import { hasEnded, scheduleText } from './scheduleText';
import DiscountForm from './DiscountForm';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

// Discounts: separate Day / Night prices and/or a kitchen use charge on
// chosen dates, a date range, weekdays, or every day. Managed per homestay;
// normal prices stay unchanged. Phumsang offers (set by the admin) are shown
// read-only below.
export default function Discounts() {
  const [homestays, setHomestays] = useState(null);
  const [homestayId, setHomestayId] = useState('');
  const [discounts, setDiscounts] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [form, setForm] = useState(null); // { discount: null | discount }
  const [offers, setOffers] = useState([]); // Phumsang offers, read-only

  useEffect(() => {
    getMyHomestays()
      .then((res) => {
        const list = res.data || [];
        setHomestays(list);
        if (list[0]) setHomestayId(list[0]._id);
      })
      .catch((err) => setError(err.message));
  }, []);

  const loadDiscounts = useCallback((id) => {
    setDiscounts(null);
    setActionError('');
    getHomestayDiscounts(id)
      .then((res) => setDiscounts(res.data || []))
      .catch((err) => {
        setDiscounts([]);
        setError(err.message);
      });
  }, []);

  useEffect(() => {
    if (!homestayId) return;
    loadDiscounts(homestayId);
    setOffers([]);
    getPlatformDiscounts(homestayId)
      .then((res) => setOffers((res.data || []).filter((d) => !hasEnded(d))))
      .catch(() => setOffers([]));
  }, [homestayId, loadDiscounts]);

  const homestay = (homestays || []).find((h) => h._id === homestayId);

  const onToggle = async (discount) => {
    setBusyId(discount._id);
    setActionError('');
    try {
      const res = await setDiscountActive(homestayId, discount._id, !discount.isActive);
      setDiscounts((list) => list.map((d) => (d._id === discount._id ? res.data : d)));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const onDelete = async (discount) => {
    const label = discount.name ? `“${discount.name}”` : 'this discount';
    if (!window.confirm(`Remove ${label}? Guests will pay your normal prices again. This cannot be undone.`)) return;
    setBusyId(discount._id);
    setActionError('');
    try {
      await deleteDiscount(homestayId, discount._id);
      setDiscounts((list) => list.filter((d) => d._id !== discount._id));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const onSaved = (saved, wasEdit) => {
    setDiscounts((list) => (wasEdit ? list.map((d) => (d._id === saved._id ? saved : d)) : [saved, ...list]));
    setForm(null);
  };

  if (error && !homestays) return <p className="page text-sm text-red-600">{error}</p>;
  if (!homestays) return <div className="page"><PageSkeleton /></div>;

  if (homestays.length === 0) {
    return (
      <div className="page">
        <PageHeader title="Discounts" description="Offer lower Day, Night and kitchen use prices on the dates you choose." />
        <div className="mt-6">
          <EmptyState
            title="Add your homestay first"
            subtitle="Discounts are set for one of your homestays"
            action={
              <Link to="/homestays/new" className="btn-primary">
                <Icon name="add" />
                Add homestay
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        title="Discounts"
        description="Offer lower Day, Night and kitchen use prices on the dates you choose. Guests see the discounted price with your normal price crossed out. Your normal prices stay unchanged."
        actions={
          <button type="button" className="btn-primary" onClick={() => setForm({ discount: null })} disabled={!homestay}>
            <Icon name="add" />
            New discount
          </button>
        }
      />

      <div className="mt-6 max-w-4xl space-y-5">
        <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          {homestays.length > 1 ? (
            <label className="block sm:w-80">
              <span className="field-label">Homestay</span>
              <select className="input" value={homestayId} onChange={(e) => setHomestayId(e.target.value)}>
                {homestays.map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.title}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              {homestay?.coverImage?.url && <img src={cldUrl(homestay.coverImage.url, 120)} loading="lazy" decoding="async" alt="" className="h-10 w-14 rounded-md object-cover" />}
              <p className="truncate text-base font-medium text-ink-900">{homestay?.title}</p>
            </div>
          )}
          {homestay && (
            <p className="text-sm text-ink-500">
              Normal prices per person:{' '}
              <span className="font-medium text-ink-900">Day {inr(homestay.dayPrice)}</span>
              <span className="mx-1.5 text-ink-300">·</span>
              <span className="font-medium text-ink-900">Night {inr(homestay.nightPrice)}</span>{' '}
              <Link to="/pricing" className="link tap ml-1 text-xs">
                Change
              </Link>
            </p>
          )}
        </div>

        {actionError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {actionError}
          </p>
        )}

        {!discounts ? (
          <Loader />
        ) : discounts.length === 0 ? (
          <EmptyState
            title="No discounts yet"
            subtitle="Create one to show a lower Day or Night price for the dates you choose, such as weekdays or a festival week."
            action={
              <button type="button" className="btn-primary" onClick={() => setForm({ discount: null })}>
                <Icon name="add" />
                New discount
              </button>
            }
          />
        ) : (
          <>
            <div className="flex flex-col gap-4">
              {discounts.map((d) => (
                <DiscountCard
                  key={d._id}
                  homestay={homestay}
                  discount={d}
                  busy={busyId === d._id}
                  onToggle={onToggle}
                  onEdit={(discount) => setForm({ discount })}
                  onDelete={onDelete}
                />
              ))}
            </div>
            <p className="flex items-start gap-2 text-xs text-ink-500">
              <Icon name="info" size={16} className="mt-px" />
              If more than one discount covers the same date, guests get the lowest price. A discount only applies while it is below your normal price.
            </p>
          </>
        )}

        {homestay && offers.length > 0 && (
          <section className="space-y-3 pt-2">
            <div>
              <h2 className="text-base font-medium text-ink-900">Phumsang offers on this homestay</h2>
              <p className="mt-0.5 text-sm text-ink-500">
                Set by Phumsang for online bookings. Where one of your discounts covers the same date, guests get the lower price.
              </p>
            </div>
            {offers.map((o) => (
              <article key={o._id} className={`card overflow-hidden ${o.isActive && !o.limitReached ? '' : 'opacity-60'}`}>
                <div className="flex flex-wrap items-start justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-lake-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-lake-800">
                      <Icon name="percent" size={14} />
                      Phumsang offer
                    </span>
                    {o.name && <h3 className="mt-2 truncate text-base font-medium text-ink-900">{o.name}</h3>}
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-700">
                      <Icon name="event" size={16} className="mt-0.5 text-ink-500" />
                      <span>{scheduleText(o)}</span>
                    </p>
                  </div>
                  {o.bookingLimitPerHomestay && (
                    <span className={`badge ${o.limitReached ? 'badge-gray' : 'badge-green'}`}>
                      {o.limitReached ? 'Limit reached' : `${o.used} of first ${o.bookingLimitPerHomestay} bookings used`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 divide-x divide-line border-t border-line">
                  <SlotPrice label="Day stay" icon="light_mode" iconClass="text-amber-500" normal={homestay.dayPrice} price={o.dayPrice} normalLabel="your normal price" />
                  <SlotPrice label="Night stay" icon="dark_mode" iconClass="text-indigo-500" normal={homestay.nightPrice} price={o.nightPrice} normalLabel="your normal price" />
                </div>
                {Number(homestay.kitchenCharge) > 0 && o.kitchenPrice != null && (
                  <div className="border-t border-line">
                    <SlotPrice label="Kitchen use" icon="skillet" iconClass="text-ink-500" normal={homestay.kitchenCharge} price={o.kitchenPrice} unit="" />
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
      </div>

      {form && homestay && (
        <DiscountForm homestay={homestay} discount={form.discount} onClose={() => setForm(null)} onSaved={onSaved} />
      )}
    </div>
  );
}