import { memo } from 'react';
import { Link } from 'react-router-dom';
import { inr, placeOf, offerFor } from '../../utils/homestay';
import ProBadge from './ProBadge';
import OfferBadge, { DiscountMeta } from './OfferBadge';
import { cldUrl } from '../../utils/image';
import { homestayPath } from '../../../seo/homestaySeo.js';

// Listing card in the YumVR style (github.com/albertkhun/Yum, .lc-card): white
// card with an 18px radius and a hairline border that lifts and turns brand
// red on hover, a 4:3 photo that zooms gently, Sora title, brand pin and
// brand-red prices.
//
// `compact`: the short version for suggestions, with only the photo, heart,
// name and prices. On phones it is also smaller, so two fit side by side.
const COMPACT = {
  heart: 'max-md:right-2 max-md:top-2 max-md:h-8 max-md:w-8 max-md:[&>span]:text-[16px]',
  body: 'max-md:gap-1 max-md:px-2.5 max-md:pb-2.5 max-md:pt-2.5',
  title: 'max-md:text-[13px]',
  prices: 'max-md:pt-2',
  label: 'max-md:text-[9px] max-md:[&>.material-symbols-outlined]:text-[12px]',
  // "/person" goes under the price: they don't fit side by side.
  price: 'max-md:flex-col max-md:gap-1 max-md:[&>span]:ml-0 max-md:[&>span:first-child]:text-[14px] max-md:[&>span:last-child]:text-[9px] max-md:[&>span:last-child]:leading-none max-[359px]:[&>span:first-child]:text-[12px]',
};

function HomestayCard({ homestay, isFavorite, onToggleFavorite, compact = false }) {
  const c = (part) => (compact ? COMPACT[part] : '');
  const id = homestay._id || homestay.id;
  const place = placeOf(homestay);
  // Owner / Phumsang discounts: the nearest upcoming offer per slot (null
  // when none). A kitchen-only offer also earns the badge.
  const dayOffer = offerFor(homestay, 'day');
  const nightOffer = offerFor(homestay, 'night');
  const hasOffer = !!(dayOffer || nightOffer || offerFor(homestay, 'kitchen'));
  const dayShown = dayOffer ? dayOffer.price : Number(homestay.dayPrice) || 0;
  const nightShown = nightOffer ? nightOffer.price : Number(homestay.nightPrice) || 0;
  const prices = [dayShown, nightShown].filter((p) => p > 0);
  const from = prices.length ? Math.min(...prices) : 0;

  const meta = [
    homestay.maxGuests && `Up to ${homestay.maxGuests} guests`,
    homestay.rooms && `${homestay.rooms} ${homestay.rooms === 1 ? 'room' : 'rooms'}`,
  ].filter(Boolean);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border-[1.5px] border-[#f0f0f0] bg-white transition-[transform,box-shadow,border-color] duration-150 ease-out hover:-translate-y-[3px] hover:border-brand hover:shadow-lift">
      {/* Image */}
      <Link to={homestayPath(homestay)} className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden bg-gray-100">
        <img
          alt={homestay.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
          src={cldUrl(homestay.coverImage?.url, 600)}
          decoding="async"
        />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(0,0,0,0.18)_100%)]" />
        {!compact && (hasOffer || homestay.isPro) && (
          <div className="absolute left-2.5 top-2.5 flex max-w-[calc(100%-3.75rem)] flex-wrap items-center gap-1.5">
            {hasOffer && <OfferBadge />}
            {homestay.isPro && <ProBadge />}
          </div>
        )}
        {!compact && from > 0 && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-baseline gap-1 rounded-[20px] bg-[rgba(17,17,17,0.72)] px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-[8px]">
            from <strong className="text-[13px] font-bold">₹{inr(from)}</strong>
          </span>
        )}
      </Link>

      {/* Favorite */}
      <button
        type="button"
        aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        aria-pressed={!!isFavorite}
        onClick={(e) => {
          e.preventDefault();
          onToggleFavorite?.(id);
        }}
        className={`absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-[8px] transition-all active:scale-90 ${
          isFavorite ? 'bg-white text-brand' : 'bg-[rgba(17,17,17,0.45)] text-white hover:bg-[rgba(17,17,17,0.65)]'
        } ${c('heart')}`}
      >
        <span className={`material-symbols-outlined text-[19px] ${isFavorite ? 'filled' : ''}`}>favorite</span>
      </button>

      {/* Content */}
      <div className={`flex flex-1 flex-col gap-[5px] px-3.5 pb-[13px] pt-3.5 ${c('body')}`}>
        <Link to={homestayPath(homestay)} className="rounded-sm">
          <h3 className={`line-clamp-2 font-display text-[15px] font-bold leading-[1.35] tracking-normal text-[#111] transition-colors duration-150 group-hover:text-brand md:text-[16px] ${c('title')}`}>
            {homestay.title}
          </h3>
        </Link>

        {!compact && place && (
          <p className="flex items-center gap-1 truncate">
            <span className="material-symbols-outlined text-[15px] text-brand">location_on</span>
            <span className="truncate text-[12.5px] leading-snug text-gray-500">{place}</span>
          </p>
        )}

        {!compact && meta.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {meta.map((m) => (
              <span key={m} className="rounded-[20px] bg-[#fff0f0] px-2 py-0.5 text-[11px] font-medium leading-[1.5] text-[#8a0f17]">
                {m}
              </span>
            ))}
          </div>
        )}

        <dl className={`mt-auto grid grid-cols-2 divide-x divide-gray-100 border-t border-gray-100 pt-[9px] ${c('prices')}`}>
          <div className={compact ? 'pr-2 md:pr-3' : 'pr-3'}>
            <dt className={`flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-gray-400 ${c('label')}`}>
              <span className="material-symbols-outlined text-[14px] text-amber-500">light_mode</span>
              <span>Day<span className={compact ? 'max-md:sr-only' : ''}> stay</span></span>
            </dt>
            <dd className={`mt-1 flex items-baseline ${c('price')}`}>
              <span className="font-display text-[17px] font-extrabold leading-none tracking-[-0.02em] text-brand">₹{inr(dayShown)}</span>
              <span className="ml-0.5 text-[10.5px] text-gray-400">/person</span>
            </dd>
            {!compact && dayOffer && <DiscountMeta originalPrice={dayOffer.originalPrice} percentOff={dayOffer.percentOff} className="mt-1.5" />}
          </div>
          <div className={compact ? 'pl-2 md:pl-3' : 'pl-3'}>
            <dt className={`flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-gray-400 ${c('label')}`}>
              <span className="material-symbols-outlined text-[14px] text-indigo-500">dark_mode</span>
              <span>Night<span className={compact ? 'max-md:sr-only' : ''}> stay</span></span>
            </dt>
            <dd className={`mt-1 flex items-baseline ${c('price')}`}>
              <span className="font-display text-[17px] font-extrabold leading-none tracking-[-0.02em] text-brand">₹{inr(nightShown)}</span>
              <span className="ml-0.5 text-[10.5px] text-gray-400">/person</span>
            </dd>
            {!compact && nightOffer && <DiscountMeta originalPrice={nightOffer.originalPrice} percentOff={nightOffer.percentOff} className="mt-1.5" />}
          </div>
        </dl>
      </div>
    </article>
  );
}

// Lists re-render when any heart is tapped; only the card whose props changed redraws.
export default memo(HomestayCard);
