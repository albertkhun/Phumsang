import { m } from 'motion/react';
import { Moon, Sun } from '@phosphor-icons/react';
import { EASE_OUT } from './Reveal';

// Glass sun/moon switch that flips the hero between the sunrise and
// moonlight photos. One button (role="switch"), with a white thumb that
// slides under the active icon.

const SLOT = 32; // px, size of each icon slot and of the thumb
const PAD = 4; // px, inset of the thumb inside the pill

const OPTIONS = [
  { key: 'day', Icon: Sun, tint: 'text-amber-500' }, // same colours as the
  { key: 'night', Icon: Moon, tint: 'text-indigo-600' }, // Day/Night stay icons
];

export default function HeroModeToggle({ mode, onChange }) {
  const night = mode === 'night';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={night}
      aria-label="Night view"
      title={night ? 'Switch to day view' : 'Switch to night view'}
      onClick={() => onChange(night ? 'day' : 'night')}
      className="relative flex rounded-full bg-black/25 shadow-lg shadow-black/20 ring-1 ring-inset ring-white/25 backdrop-blur-md transition-colors hover:bg-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      style={{ padding: PAD }}
    >
      <m.span
        aria-hidden="true"
        className="absolute rounded-full bg-white shadow-md shadow-black/25"
        style={{ top: PAD, left: PAD, width: SLOT, height: SLOT }}
        initial={false}
        animate={{ x: night ? SLOT : 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
      />
      {OPTIONS.map(({ key, Icon, tint }) => {
        const active = (key === 'night') === night;
        return (
          <span
            key={key}
            aria-hidden="true"
            className={`relative z-10 flex items-center justify-center transition-colors duration-300 ${
              active ? tint : 'text-white/85'
            }`}
            style={{ width: SLOT, height: SLOT }}
          >
            <Icon size={18} weight={active ? 'fill' : 'regular'} />
          </span>
        );
      })}
    </button>
  );
}
