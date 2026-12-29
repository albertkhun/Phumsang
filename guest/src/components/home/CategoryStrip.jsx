import { Link } from 'react-router-dom';
import { FloatingHomestayIcon, LandHomestayIcon, PicnicSpotIcon, ResortIcon } from './CategoryIcons';
import { Reveal, Stagger, StaggerItem } from './Reveal';

// Kinds of places PHUMSANG offers. Display only: just floating homestays are
// live today, the rest show a "Coming soon" pill until they launch.
const CATEGORIES = [
  { key: 'floating', Icon: FloatingHomestayIcon, label: 'Floating Homestay', to: '/explore' },
  { key: 'land', Icon: LandHomestayIcon, label: 'Land Homestay', soon: true },
  { key: 'resort', Icon: ResortIcon, label: 'Resort', soon: true },
  { key: 'picnic', Icon: PicnicSpotIcon, label: 'Picnic Spot', soon: true },
];

// Live categories are red with an underline; upcoming ones are grey with a
// "Coming soon" pill. Every label is two lines tall, so the underline and the
// pills start at the same height.
function Tile({ Icon, label, soon }) {
  return (
    <>
      <Icon className={`h-11 w-11 ${soon ? 'text-gray-500' : 'text-primary'}`} />
      <span
        className={`mt-2.5 flex min-h-[2.5em] items-start justify-center font-body-md text-[12px] leading-[1.25] min-[360px]:text-[13px] ${
          soon ? 'font-medium text-on-surface' : 'font-bold text-primary'
        }`}
      >
        {label}
      </span>
      {soon ? (
        <span className="mt-2 whitespace-nowrap rounded-full bg-surface-container-high px-1 font-body-md text-[9px] font-medium leading-5 tracking-tight text-on-surface-variant min-[360px]:px-1.5 min-[360px]:tracking-normal min-[375px]:text-[10px] min-[390px]:px-2">
          Coming soon
        </span>
      ) : (
        <span className="mt-2 h-[3px] w-full rounded-full bg-primary" aria-hidden="true" />
      )}
    </>
  );
}

// Mobile only (hidden from md up).
export default function CategoryStrip() {
  const item = 'flex flex-col items-center text-center';

  return (
    <nav aria-labelledby="categories-title" className="mb-8 border-b border-outline-variant pb-6 md:hidden">
      <Reveal
        as="h2"
        id="categories-title"
        className="mb-6 font-headline-md text-[26px] font-bold leading-[1.1] tracking-[-0.02em] text-on-surface min-[360px]:text-[28px] min-[390px]:text-[32px]"
      >
        Explore by category
      </Reveal>
      <Stagger as="ul" className="grid grid-cols-4 items-start gap-2">
        {CATEGORIES.map(({ key, to, ...tile }) => (
          <StaggerItem as="li" key={key} className="min-w-0">
            {tile.soon ? (
              <div aria-disabled="true" className={item}>
                <Tile {...tile} />
              </div>
            ) : (
              <Link
                to={to}
                className={`${item} rounded-sm transition-opacity active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-background`}
              >
                <Tile {...tile} />
              </Link>
            )}
          </StaggerItem>
        ))}
      </Stagger>
    </nav>
  );
}
