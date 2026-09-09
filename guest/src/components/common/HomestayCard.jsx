import { Link } from 'react-router-dom';

export default function HomestayCard({ homestay, isFavorite, onToggleFavorite }) {
  const id = homestay._id || homestay.id;

  return (
    <article
      className="
        relative bg-surface rounded-lg shadow-card overflow-hidden group
        hover:-translate-y-1 hover:shadow-lg transition-all duration-300
        border border-outline-variant/10

        /* Mobile */
        min-w-[82vw] sm:min-w-0
        rounded-2xl
        md:min-w-0 md:rounded-lg
      "
    >
      {/* Image */}
      <Link
        to={`/homestays/${id}`}
        className="
          relative aspect-[16/10] w-full overflow-hidden block
          md:aspect-[16/9]
        "
      >
        <img
          alt={homestay.title}
          className="
            w-full h-full object-cover
            group-hover:scale-105 transition-transform duration-500
          "
          src={homestay.coverImage?.url}
        />
      </Link>

      {/* Favorite */}
      <button
        type="button"
        aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        onClick={(e) => {
          e.preventDefault();
          onToggleFavorite?.(id);
        }}
        className={`
          absolute
          top-3 right-3
          md:top-4 md:right-4
          bg-surface/95 backdrop-blur-sm
          p-2
          rounded-full
          shadow-sm
          transition-colors
          ${
            isFavorite
              ? 'text-error'
              : 'text-on-surface-variant hover:text-error'
          }
        `}
      >
        <span
          className={`material-symbols-outlined text-[20px] ${
            isFavorite ? 'filled' : ''
          }`}
        >
          favorite
        </span>
      </button>

      {/* Content */}
      <div className="p-4 md:p-6">
        <h3
          className="
            font-headline-md
            text-[18px]
            md:text-[20px]
            leading-tight
            text-on-surface
            mb-1
            truncate
          "
        >
          {homestay.title}
        </h3>

        {/* Location - only shown if available in your API */}
        {homestay.location && (
          <div className="flex items-center gap-1.5 mb-4 text-on-surface-variant">
            <span className="material-symbols-outlined text-[16px]">
              location_on
            </span>
            <span className="font-body-md text-[13px] truncate">
              {typeof homestay.location === 'string'
                ? homestay.location
                : homestay.location?.name || homestay.location?.address}
            </span>
          </div>
        )}

        {/* Pricing */}
        <div
          className="
            flex flex-col gap-2
            pt-3
            md:pt-4
            border-t border-outline-variant/20
          "
        >
          <div className="flex justify-between items-center gap-3">
            <span
              className="
                font-label-sm
                text-[10px]
                md:text-label-sm
                text-on-surface-variant
                uppercase
                tracking-wider
              "
            >
              Day Stay
            </span>

            <span
              className="
                font-body-md
                text-[14px]
                md:text-body-md
                text-on-surface
                font-semibold
              "
            >
              ₹{homestay.dayPrice}
              <span className="text-on-surface-variant font-normal text-[12px]">
                /person
              </span>
            </span>
          </div>

          <div className="flex justify-between items-center gap-3">
            <span
              className="
                font-label-sm
                text-[10px]
                md:text-label-sm
                text-on-surface-variant
                uppercase
                tracking-wider
              "
            >
              Night Stay
            </span>

            <span
              className="
                font-body-md
                text-[14px]
                md:text-body-md
                text-on-surface
                font-semibold
              "
            >
              ₹{homestay.nightPrice}
              <span className="text-on-surface-variant font-normal text-[12px]">
                /person
              </span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}