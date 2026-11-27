import { Link } from 'react-router-dom';
import { inr, placeOf } from '../../utils/homestay';

export default function HomestayCard({ homestay, isFavorite, onToggleFavorite }) {
  const id = homestay._id || homestay.id;
  const place = placeOf(homestay);
  const prices = [Number(homestay.dayPrice) || 0, Number(homestay.nightPrice) || 0].filter((p) => p > 0);
  const from = prices.length ? Math.min(...prices) : 0;

  const meta = [
    homestay.maxGuests && `Up to ${homestay.maxGuests} guests`,
    homestay.rooms && `${homestay.rooms} ${homestay.rooms === 1 ? 'room' : 'rooms'}`,
  ].filter(Boolean);

  return (
    <article className="group relative flex h-full flex-col">
      {/* Image */}
      <Link
        to={`/homestays/${id}`}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-container md:aspect-[5/4]"
      >
        <img
          alt={homestay.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          src={homestay.coverImage?.url}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        {from > 0 && (
          <span className="absolute bottom-3 left-3 inline-flex items-baseline gap-1 rounded-full bg-surface-bright/95 px-3 py-1.5 font-body-md text-[12px] text-on-surface-variant shadow-sm backdrop-blur-sm">
            from <strong className="text-[16px] font-semibold text-on-surface">₹{inr(from)}</strong>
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
        className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full shadow-sm backdrop-blur-md transition-all active:scale-90 ${
          isFavorite ? 'bg-surface-bright text-tertiary' : 'bg-black/25 text-white hover:bg-black/40'
        }`}
      >
        <span className={`material-symbols-outlined text-[20px] ${isFavorite ? 'filled' : ''}`}>favorite</span>
      </button>

      {/* Content */}
      <div className="flex flex-1 flex-col px-1 pt-4">
        <Link to={`/homestays/${id}`} className="rounded-sm">
          <h3 className="truncate font-headline-md text-[20px] font-bold leading-tight text-on-surface transition-colors group-hover:text-primary md:text-[22px]">
            {homestay.title}
          </h3>
        </Link>

        {place && (
          <p className="mt-1 flex items-center gap-1 truncate font-body-md text-[13px] text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px]">location_on</span>
            <span className="truncate">{place}</span>
          </p>
        )}

        {meta.length > 0 && (
          <p className="mt-1 font-body-md text-[13px] text-on-surface-variant">{meta.join(' · ')}</p>
        )}

        <dl className="mt-4 grid grid-cols-2 divide-x divide-outline-variant/70 border-t border-outline-variant/70 pt-3">
          <div className="pr-3">
            <dt className="flex items-center gap-1 font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
              <span className="material-symbols-outlined text-[14px] text-tertiary">light_mode</span>
              Day stay
            </dt>
            <dd className="mt-1.5 font-body-md text-[15px] font-semibold text-on-surface">
              ₹{inr(homestay.dayPrice)}
              <span className="text-[12px] font-normal text-on-surface-variant"> /person</span>
            </dd>
          </div>
          <div className="pl-3">
            <dt className="flex items-center gap-1 font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
              <span className="material-symbols-outlined text-[14px] text-primary">dark_mode</span>
              Night stay
            </dt>
            <dd className="mt-1.5 font-body-md text-[15px] font-semibold text-on-surface">
              ₹{inr(homestay.nightPrice)}
              <span className="text-[12px] font-normal text-on-surface-variant"> /person</span>
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
