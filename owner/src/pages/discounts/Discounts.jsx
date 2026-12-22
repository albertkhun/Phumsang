import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyHomestays, getHomestayDiscounts, setDiscountActive, deleteDiscount } from '../../api/ownerApi';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { inr } from '../../utils/format';
import DiscountCard from './DiscountCard';
import DiscountForm from './DiscountForm';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

// Discounts: separate Day / Night prices on chosen dates, a date range,
// weekdays, or every day. Managed per homestay; normal prices stay unchanged.
export default function Discounts() {
  const [homestays, setHomestays] = useState(null);
  const [homestayId, setHomestayId] = useState('');
  const [discounts, setDiscounts] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [form, setForm] = useState(null); // { discount: null | discount }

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
    if (homestayId) loadDiscounts(homestayId);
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
        <PageHeader title="Discounts" description="Offer lower Day and Night prices on the dates you choose." />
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
        description="Offer lower Day and Night prices on the dates you choose. Guests see the discounted price with your normal price crossed out. Your normal prices stay unchanged."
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
              <Link to="/pricing" className="link ml-1 text-xs">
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
      </div>

      {form && homestay && (
        <DiscountForm homestay={homestay} discount={form.discount} onClose={() => setForm(null)} onSaved={onSaved} />
      )}
    </div>
  );
}