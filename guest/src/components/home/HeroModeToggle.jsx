import { m } from 'motion/react';
import { EASE_OUT } from './Reveal';

// Glass sun/moon switch that flips the hero between the sunrise and
// moonlight photos. One button (role="switch"), with a thumb that slides
// between the two icons.

const SEGMENT = 36; // px, width of each icon slot (and the thumb)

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
      className="relative flex items-center rounded-full bg-white/15 p-1 shadow-lg shadow-black/20 ring-1 ring-white/30 backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <m.span
        aria-hidden="true"
        className="absolute left-1 top-1 rounded-full bg-white/90 shadow-md"
        style={{ width: SEGMENT, height: SEGMENT }}
        initial={false}
        animate={{ x: night ? SEGMENT : 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      />
      {['light_mode', 'dark_mode'].map((icon) => {
        const active = (icon === 'dark_mode') === night;
        return (
          <span
            key={icon}
            aria-hidden="true"
            className={`material-symbols-outlined relative z-10 grid place-items-center text-[18px] transition-colors duration-300 ${
              active ? 'text-inverse-surface' : 'text-white/80'
            }`}
            style={{ width: SEGMENT, height: SEGMENT }}
          >
            {icon}
          </span>
        );
      })}
    </button>
  );
}
