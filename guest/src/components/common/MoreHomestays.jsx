import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import HomestayCard from './HomestayCard';
import SeeAllCard from './SeeAllCard';
import { listHomestays } from '../../api/homestayApi';
import useFavorites from '../../hooks/useFavorites';

const MAX_SHOWN = 3;

// Random picks at the end of a homestay page, without the homestay being
// viewed. Hidden when there are no others or they fail to load.
export default function MoreHomestays({ currentId }) {
  const [homestays, setHomestays] = useState([]);
  const { favoriteIds, toggleFavorite } = useFavorites();

  useEffect(() => {
    let cancelled = false;
    // One extra, in case the homestay being viewed is among the picks.
    listHomestays({ limit: MAX_SHOWN + 1, sort: 'random' })
      .then((res) => {
        if (cancelled) return;
        setHomestays(res.data.homestays.filter((h) => String(h._id) !== String(currentId)).slice(0, MAX_SHOWN));
      })
      .catch(() => {
        if (!cancelled) setHomestays([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentId]);

  if (homestays.length === 0) return null;

  return (
    <section
      aria-labelledby="more-homestays"
      className="mx-auto max-w-container-max px-margin-mobile md:px-gutter md:pb-section-padding"
    >
      <div className="border-t border-outline-variant pt-8 md:pt-14">
        <div className="mb-5 flex items-end justify-between gap-4 md:mb-8">
          <div>
            <p className="mb-1 text-[14px] font-bold text-tertiary">Keep exploring</p>
            <h2 id="more-homestays" className="font-headline-md text-[24px] font-bold leading-tight text-on-surface md:text-[28px]">
              More Homestays
            </h2>
          </div>
          <Link
            to="/explore"
            className="group flex flex-shrink-0 items-center gap-1 whitespace-nowrap py-1 font-body-md text-[14px] font-semibold text-on-surface transition-colors hover:text-brand"
          >
            See all
            <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">arrow_forward</span>
          </Link>
        </div>

        {/* Mobile: swipeable row, two full cards at a time, ending in "See all". Tablet: 2 cards. Desktop: 3. */}
        <div className="no-scrollbar -mx-margin-mobile flex snap-x snap-mandatory scroll-px-margin-mobile gap-3 overflow-x-auto px-margin-mobile pb-3 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-3">
          {homestays.map((homestay, i) => (
            <div
              key={homestay._id}
              className={`w-[calc((100%-12px)/2)] max-w-[220px] flex-shrink-0 snap-start md:w-auto md:max-w-none ${i === 2 ? 'md:hidden lg:block' : ''}`}
            >
              <HomestayCard compact homestay={homestay} isFavorite={favoriteIds.has(homestay._id)} onToggleFavorite={toggleFavorite} />
            </div>
          ))}
          <div className="w-[120px] flex-shrink-0 snap-start md:hidden">
            <SeeAllCard />
          </div>
        </div>
      </div>
    </section>
  );
}
