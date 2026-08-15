import { Link } from 'react-router-dom';

export default function HomestayCard({ homestay, isFavorite, onToggleFavorite }) {
  const id = homestay._id || homestay.id;

  return (
    <article className="relative bg-surface rounded-lg shadow-card overflow-hidden group hover:-translate-y-1 hover:shadow-lg transition-all duration-300 border border-outline-variant/10">
      <Link to={`/homestays/${id}`} className="relative aspect-[16/9] w-full overflow-hidden block">
        <img
          alt={homestay.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          src={homestay.coverImage?.url}
        />
      </Link>
      <button
        aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        onClick={() => onToggleFavorite?.(id)}
        className={`absolute top-4 right-4 bg-surface/90 backdrop-blur-sm p-2 rounded-full shadow-sm transition-colors ${
          isFavorite ? 'text-error' : 'text-on-surface-variant hover:text-error'
        }`}
      >
        <span className={`material-symbols-outlined ${isFavorite ? 'filled' : ''}`}>favorite</span>
      </button>
      <div className="p-6">
        <h3 className="font-headline-md text-[20px] leading-tight text-on-surface mb-4 truncate">
          {homestay.title}
        </h3>
        <div className="flex flex-col gap-2 pt-4 border-t border-outline-variant/20">
          <div className="flex justify-between items-center">
            <span className="font-label-sm text-label-sm text-on-surface-variant uppercase">
              Day Stay
            </span>
            <span className="font-body-md text-body-md text-on-surface font-semibold">
              ₹{homestay.dayPrice}
              <span className="text-on-surface-variant font-normal">/person</span>
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-label-sm text-label-sm text-on-surface-variant uppercase">
              Night Stay
            </span>
            <span className="font-body-md text-body-md text-on-surface font-semibold">
              ₹{homestay.nightPrice}
              <span className="text-on-surface-variant font-normal">/person</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
