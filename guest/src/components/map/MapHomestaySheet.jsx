import { Link } from 'react-router-dom';
import { AnimatePresence, m, useDragControls } from 'motion/react';
import HomestayCard from '../common/HomestayCard';
import { inr, placeOf, offerFor } from '../../utils/homestay';
import ProBadge from '../common/ProBadge';
import OfferBadge, { DiscountMeta } from '../common/OfferBadge';
import { cldUrl } from '../../utils/image';
import { homestayPath } from '../../../seo/homestaySeo.js';

// Space the mobile BottomNav takes at the bottom of the screen.
export const NAV_SPACE = 'calc(max(10px, env(safe-area-inset-bottom)) + 72px)';

function FavoriteButton({ isFavorite, onClick, className = '' }) {
  return (
    <button
      type="button"
      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={!!isFavorite}
      onClick={onClick}
      className={`flex items-center justify-center rounded-full shadow-sm backdrop-blur-md transition-all active:scale-90 ${
        isFavorite ? 'bg-surface-bright text-tertiary' : 'bg-black/30 text-white hover:bg-black/45'
      } ${className}`}
    >
      <span className={`material-symbols-outlined text-[17px] ${isFavorite ? 'filled' : ''}`}>favorite</span>
    </button>
  );
}

// Mobile: the homepage card's details in a compact row (photo left, details
// right) so the map stays visible above it.
function CompactCard({ homestay, isFavorite, onToggleFavorite }) {
  const id = homestay._id || homestay.id;
  const place = placeOf(homestay);
  const meta = [
    homestay.maxGuests && `Up to ${homestay.maxGuests} guests`,
    homestay.rooms && `${homestay.rooms} ${homestay.rooms === 1 ? 'room' : 'rooms'}`,
  ].filter(Boolean);
  // Owner / Phumsang discounts: the nearest upcoming offer per slot (null
  // when none). A kitchen-only offer also earns the badge.
  const dayOffer = offerFor(homestay, 'day');
  const nightOffer = offerFor(homestay, 'night');

  return (
    <article className="flex gap-3">
      <div className="relative h-[116px] w-[116px] shrink-0">
        <Link to={homestayPath(homestay)} className="block h-full w-full overflow-hidden rounded-2xl bg-surface-container">
          <img alt={homestay.title} className="h-full w-full object-cover" src={cldUrl(homestay.coverImage?.url, 600)} decoding="async" />
        </Link>
        <FavoriteButton
          isFavorite={isFavorite}
          onClick={() => onToggleFavorite?.(id)}
          className="absolute right-1.5 top-1.5 h-8 w-8"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={homestayPath(homestay)} className="rounded-sm">
          <h3 className="truncate font-display text-[16px] font-bold leading-tight text-[#111]">{homestay.title}</h3>
        </Link>
        {place && (
          <p className="mt-1 flex items-center gap-1 truncate font-body-md text-[12.5px] text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px] text-brand">location_on</span>
            <span className="truncate">{place}</span>
          </p>
        )}
        {meta.length > 0 && (
          <p className="mt-0.5 truncate font-body-md text-[12px] text-on-surface-variant">{meta.join(' · ')}</p>
        )}
        {(dayOffer || nightOffer || homestay.isPro) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {(dayOffer || nightOffer) && <OfferBadge className="whitespace-nowrap" />}
            {homestay.isPro && <ProBadge className="whitespace-nowrap" />}
          </div>
        )}

        <dl className="mt-auto grid grid-cols-2 divide-x divide-outline-variant/70 border-t border-outline-variant/70 pt-2">
          <div className="pr-2">
            <dt className="flex items-center gap-0.5 font-label-sm text-[9.5px] uppercase tracking-[0.1em] text-on-surface-variant">
              <span className="material-symbols-outlined text-[13px] text-amber-500">light_mode</span>
              Day stay
            </dt>
            <dd className="mt-0.5 font-display text-[15px] font-extrabold leading-none tracking-[-0.02em] text-brand">
              ₹{inr(dayOffer ? dayOffer.price : homestay.dayPrice)}
              <span className="text-[11px] font-normal text-on-surface-variant"> /person</span>
              {dayOffer && <DiscountMeta originalPrice={dayOffer.originalPrice} percentOff={dayOffer.percentOff} className="mt-1 font-body-md" />}
            </dd>
          </div>
          <div className="pl-2">
            <dt className="flex items-center gap-0.5 font-label-sm text-[9.5px] uppercase tracking-[0.1em] text-on-surface-variant">
              <span className="material-symbols-outlined text-[13px] text-indigo-500">dark_mode</span>
              Night stay
            </dt>
            <dd className="mt-0.5 font-display text-[15px] font-extrabold leading-none tracking-[-0.02em] text-brand">
              ₹{inr(nightOffer ? nightOffer.price : homestay.nightPrice)}
              <span className="text-[11px] font-normal text-on-surface-variant"> /person</span>
              {nightOffer && <DiscountMeta originalPrice={nightOffer.originalPrice} percentOff={nightOffer.percentOff} className="mt-1 font-body-md" />}
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

// The selected homestay plus "Book Now" (opens its detail page to book).
// Mobile: a compact card floating just above the BottomNav (drag the handle
// down to close). Desktop: the full homepage card in a panel left of the map.
export default function MapHomestaySheet({ homestay, isFavorite, onToggleFavorite, onClose }) {
  const dragControls = useDragControls();
  const id = homestay?._id || homestay?.id;

  return (
    <AnimatePresence>
      {homestay && (
        <m.section
          key="sheet"
          aria-label={`${homestay.title} preview`}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          drag="y"
          dragListener={false}
          dragControls={dragControls}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.7 }}
          onDragEnd={(_, info) => {
            if (info.offset.y > 60 || info.velocity.y > 500) onClose();
          }}
          style={{ '--nav-space': NAV_SPACE }}
          className="absolute inset-x-3 bottom-[calc(var(--nav-space)+8px)] z-40 rounded-[24px] bg-surface-bright px-3 pb-3 shadow-[0_8px_32px_rgba(0,0,0,0.3)] md:inset-x-auto md:bottom-auto md:left-6 md:top-[96px] md:max-h-[calc(100dvh-120px)] md:w-[380px] md:overflow-y-auto md:px-4 md:pb-4"
        >
          <div className="relative flex h-6 items-center justify-center md:h-9">
            <button
              type="button"
              aria-label="Close preview"
              onPointerDown={(e) => dragControls.start(e)}
              onClick={onClose}
              className="flex h-6 w-20 touch-none items-center justify-center md:hidden"
            >
              <span className="h-1 w-10 rounded-full bg-outline-variant" />
            </button>
            <button
              type="button"
              aria-label="Close preview"
              onClick={onClose}
              className="absolute right-0 top-1 hidden h-8 w-8 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container md:flex"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div className="md:hidden">
            <CompactCard homestay={homestay} isFavorite={isFavorite} onToggleFavorite={onToggleFavorite} />
          </div>
          <div className="hidden md:block">
            <HomestayCard homestay={homestay} isFavorite={isFavorite} onToggleFavorite={onToggleFavorite} />
          </div>

          <Link to={homestayPath(homestay)} className="btn-primary mt-3 w-full py-2.5 md:mt-4 md:py-3">
            Book Now
            <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </Link>
        </m.section>
      )}
    </AnimatePresence>
  );
}