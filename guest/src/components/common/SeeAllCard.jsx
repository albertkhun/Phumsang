import { Link } from 'react-router-dom';

// Last card of a swipeable homestay row: opens the full list on /explore.
export default function SeeAllCard() {
  return (
    <Link
      to="/explore"
      className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border-[1.5px] border-[#f0f0f0] bg-white font-display text-[15px] font-bold text-[#111] transition-colors active:border-brand active:text-brand"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white">
        <span className="material-symbols-outlined text-[22px]">arrow_forward</span>
      </span>
      See all
    </Link>
  );
}
