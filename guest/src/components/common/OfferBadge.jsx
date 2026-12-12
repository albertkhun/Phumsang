import { inr } from '../../utils/homestay';

// "Special offer" pill for homestays with an owner discount (same family as
// the green Popular badge).
export default function OfferBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[20px] bg-[rgba(220,252,231,0.95)] px-2.5 py-[3px] text-[10px] font-bold uppercase leading-[1.4] tracking-[0.04em] text-[#15803d] backdrop-blur-[8px] ${className}`}
    >
      <span className="material-symbols-outlined filled text-[12px]" aria-hidden="true">sell</span>
      Special offer
    </span>
  );
}

// The normal price crossed out plus the "% OFF" pill, shown under a
// discounted price.
export function DiscountMeta({ originalPrice, percentOff, className = '' }) {
  return (
    <span className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className="text-[11px] font-medium text-gray-400 line-through">
        <span className="sr-only">Original price </span>₹{inr(originalPrice)}
      </span>
      <span className="rounded-full bg-green-100 px-1.5 py-px text-[10px] font-bold uppercase leading-[1.5] text-green-700">
        {percentOff}% off
      </span>
    </span>
  );
}