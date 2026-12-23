import { Link } from 'react-router-dom';
import { Farm, House, Island, PicnicTable } from '@phosphor-icons/react';
import { Stagger, StaggerItem } from './Reveal';

// Kinds of places PHUMSANG offers. Display only: just floating homestays are
// live today, the rest show a "Soon" badge until they launch.
const CATEGORIES = [
  { key: 'floating', Icon: House, label: 'Floating Homestay', to: '/explore' },
  { key: 'land', Icon: Farm, label: 'Land Homestay', soon: true },
  { key: 'resort', Icon: Island, label: 'Resort', soon: true },
  { key: 'picnic', Icon: PicnicTable, label: 'Picnic Spot', soon: true },
];

// Mobile only (hidden from md up). Live categories get a solid red outline;
// upcoming ones a dashed outline with a red "Soon" tag on top.
function Tile({ Icon, label, soon }) {
  return (
    <>
      <span
        className={`relative flex h-14 w-14 items-center justify-center rounded-xl border bg-surface-bright text-primary transition-colors duration-200 ${
          soon ? 'border-dashed border-primary/50' : 'border-primary group-active:bg-primary/5'
        }`}
      >
        <Icon size={28} weight="light" aria-hidden="true" />
        {soon && (
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-primary px-1.5 font-body-md text-[10px] font-semibold leading-4 text-on-primary ring-2 ring-background">
            Soon
          </span>
        )}
      </span>
      <span className={`mt-2 font-body-md text-[13px] font-medium leading-tight ${soon ? 'text-on-surface-variant' : 'text-on-surface'}`}>
        {label}
      </span>
    </>
  );
}

export default function CategoryStrip() {
  const item = 'group flex flex-col items-center text-center';

  return (
    <nav aria-label="Categories" className="mb-10 md:hidden">
      <Stagger as="ul" className="grid grid-cols-4 items-start gap-2 pt-2">
        {CATEGORIES.map(({ key, to, ...tile }) => (
          <StaggerItem as="li" key={key}>
            {tile.soon ? (
              <div aria-disabled="true" className={item}>
                <Tile {...tile} />
              </div>
            ) : (
              <Link
                to={to}
                className={`${item} rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-background`}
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
