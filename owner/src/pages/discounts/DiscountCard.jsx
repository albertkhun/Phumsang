import Icon from '../../components/common/Icon';
import { inr } from '../../utils/format';
import { hasEnded, percentOff, scheduleText } from './scheduleText';

const priceText = (n) => (Number(n) === 0 ? 'Free' : inr(n));

// One slot's price, in the same look guests see on the listing:
// big discounted price, normal price crossed out, "% OFF" pill.
// `unit` is "/person" for Day / Night; the kitchen charge is a flat amount.
export function SlotPrice({ label, icon, iconClass, normal, price, unit = '/person', normalLabel = 'your normal price' }) {
  const has = price != null;
  const applies = has && Number(price) < Number(normal);
  const off = applies ? percentOff(normal, price) : 0;

  return (
    <div className="min-w-0 px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-500">
        <Icon name={icon} size={16} className={iconClass} />
        {label}
      </p>
      {applies ? (
        <>
          <p className="mt-1.5 flex items-baseline gap-1">
            <span className="font-display text-2xl font-bold leading-none text-brand">{priceText(price)}</span>
            {unit && Number(price) > 0 && <span className="text-xs text-ink-500">{unit}</span>}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sand-100 px-2.5 py-0.5 text-sm font-medium text-ink-500 line-through">{inr(normal)}</span>
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold uppercase text-green-700">{Number(price) === 0 ? 'Free' : `${off}% off`}</span>
          </p>
        </>
      ) : has ? (
        <p className="mt-2 text-xs text-red-600">
          {priceText(price)} is not below {normalLabel} of {inr(normal)}, so it is not applied.
        </p>
      ) : (
        <p className="mt-2 text-sm text-ink-500">
          No discount
          <span className="block text-xs">Normal price {inr(normal)}</span>
        </p>
      )}
    </div>
  );
}

export default function DiscountCard({ homestay, discount, busy, onToggle, onEdit, onDelete }) {
  const ended = hasEnded(discount);
  const live = discount.isActive && !ended;

  return (
    <article className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                live ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
              }`}
            >
              <Icon name="sell" size={14} />
              Special offer
            </span>
            {ended ? (
              <span className="badge badge-gray">Ended</span>
            ) : discount.isActive ? (
              <span className="badge badge-green">Active</span>
            ) : (
              <span className="badge badge-gray">Inactive</span>
            )}
          </div>
          {discount.name && <h3 className="mt-2 truncate text-base font-medium text-ink-900">{discount.name}</h3>}
          <p className={`flex items-start gap-1.5 text-sm text-ink-700 ${discount.name ? 'mt-1' : 'mt-2'}`}>
            <Icon name="event" size={16} className="mt-0.5 text-ink-500" />
            <span>{scheduleText(discount)}</span>
          </p>
        </div>

        <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-ink-700">
          <span>{discount.isActive ? 'Active' : 'Inactive'}</span>
          <button
            type="button"
            role="switch"
            aria-checked={discount.isActive}
            aria-label={discount.isActive ? 'Deactivate discount' : 'Activate discount'}
            disabled={busy}
            onClick={() => onToggle(discount)}
            className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${discount.isActive ? 'bg-lake-800' : 'bg-ink-300'}`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-soft transition-transform ${
                discount.isActive ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </label>
      </div>

      <div className={`grid grid-cols-2 divide-x divide-line border-t border-line ${live ? '' : 'opacity-60'}`}>
        <SlotPrice label="Day stay" icon="light_mode" iconClass="text-amber-500" normal={homestay.dayPrice} price={discount.dayPrice} />
        <SlotPrice label="Night stay" icon="dark_mode" iconClass="text-indigo-500" normal={homestay.nightPrice} price={discount.nightPrice} />
      </div>
      {(Number(homestay.kitchenCharge) > 0 || discount.kitchenPrice != null) && (
        <div className={`border-t border-line ${live ? '' : 'opacity-60'}`}>
          <SlotPrice label="Kitchen use" icon="skillet" iconClass="text-ink-500" normal={homestay.kitchenCharge} price={discount.kitchenPrice} unit="" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-sand-50 px-5 py-3">
        <button type="button" onClick={() => onEdit(discount)} disabled={busy} className="btn-secondary h-9 px-4">
          <Icon name="edit" size={16} />
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(discount)}
          disabled={busy}
          className="btn-ghost h-9 px-3 text-red-600 hover:bg-red-50 hover:text-red-700"
        >
          <Icon name="delete" size={16} />
          Remove
        </button>
      </div>
    </article>
  );
}