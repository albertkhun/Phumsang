import { useEffect, useRef, useState } from 'react';
import { animate, m, useReducedMotion, useScroll, useTransform } from 'motion/react';
import PhumdiRings from './PhumdiRings';
import HeroSearch from './HeroSearch';
import { EASE_OUT } from './Reveal';

// Full-screen opening section of the guest homepage.
// Layers (back to front): drifting lake photo with scroll parallax → colour
// wash → moving mist → floating phumdi rings → headline, search and live stats.
// As the page scrolls, the photo moves slower than the page and the content
// lifts and fades. Everything is still under "reduce motion".

const LINE_ONE = ['Wake', 'up', 'on'];
const LINE_ONE_ACCENT = ['the', 'water.'];
const LINE_TWO = ['Floating', 'homestays', 'on'];

const headline = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } } };
const word = { hidden: { y: '110%' }, show: { y: '0%', transition: { duration: 0.8, ease: EASE_OUT } } };

function Word({ children, className = '' }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.12em] align-bottom">
      <m.span variants={word} className={`inline-block ${className}`}>
        {children}
      </m.span>
    </span>
  );
}

// Splits a line into words joined by real spaces (so it still reads as text).
function Words({ words, className }) {
  return words.map((w, i) => (
    <span key={`${w}-${i}`}>
      <Word className={className}>{w}</Word>
      {i < words.length - 1 ? ' ' : ''}
    </span>
  ));
}

function CountUp({ value, prefix = '' }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return undefined;
    }
    const controls = animate(0, value, { duration: 1.6, ease: EASE_OUT, delay: 0.9, onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <span className="tabular-nums">
      {prefix}
      {shown.toLocaleString('en-IN')}
    </span>
  );
}

const fadeIn = (delay) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE_OUT, delay },
});

export default function CinematicHero({ homestayCount, advance, nextId }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '20%']);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -90]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.7], [1, reduce ? 1 : 0]);
  const shade = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 0.5]);

  const chips = [
    homestayCount > 0 && { icon: 'cottage', node: <><CountUp value={homestayCount} /> floating {homestayCount === 1 ? 'homestay' : 'homestays'}</> },
    { icon: 'routine', node: 'Day & night stays' },
    advance > 0 && { icon: 'lock', node: <><CountUp value={advance} prefix="₹" /> advance to book</> },
  ].filter(Boolean);

  const scrollNext = () => document.getElementById(nextId)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });

  return (
    // z-20 keeps the search dropdowns above the sections below the hero.
    <section ref={ref} className="relative z-20 flex min-h-[100svh] items-center pt-[72px] md:min-h-[max(700px,100vh)]">
      {/* Backdrop */}
      <div className="absolute inset-0 overflow-hidden bg-inverse-surface" aria-hidden="true">
        <m.div style={{ y: bgY }} className="absolute inset-x-0 -top-[4%] h-[118%]">
          <img src="/loktak-lake-hero.jpg" alt="" fetchpriority="high" className="animate-kenburns h-full w-full object-cover" />
        </m.div>
        <div className="absolute inset-0 bg-gradient-to-b from-[rgba(16,38,44,0.55)] via-[rgba(16,38,44,0.3)] to-[rgba(16,38,44,0.9)]" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(ellipse_at_50%_120%,rgba(181,80,42,0.35),transparent_65%)]" />
        <div className="animate-mist absolute -left-1/4 top-[18%] h-[45%] w-[90%] rounded-full bg-[radial-gradient(closest-side,rgba(251,247,240,0.18),transparent)] blur-2xl" />
        <div className="animate-mist absolute -right-1/4 bottom-[12%] h-[40%] w-[80%] rounded-full bg-[radial-gradient(closest-side,rgba(246,207,181,0.14),transparent)] blur-2xl [animation-delay:-9s] [animation-direction:alternate-reverse]" />
        <PhumdiRings variant="hero" />
        <m.div style={{ opacity: shade }} className="absolute inset-0 bg-[#10262c]" />
      </div>

      {/* Content */}
      <m.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="relative mx-auto flex w-full max-w-container-max flex-col items-center px-margin-mobile py-10 text-center text-on-primary md:px-gutter md:py-16"
      >
        <m.span
          {...fadeIn(0.05)}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 font-label-sm text-[11px] uppercase tracking-[0.2em] backdrop-blur-md md:mb-8"
        >
          <span className="material-symbols-outlined text-[16px] text-primary-fixed">location_on</span>
          Loktak Lake · Manipur
        </m.span>

        <m.h1 variants={headline} initial="hidden" animate="show" className="max-w-4xl">
          <span className="block font-display-lg text-[48px] font-bold leading-[1] tracking-[-0.035em] sm:text-[60px] md:text-[80px]">
            <Words words={LINE_ONE} /> <Words words={LINE_ONE_ACCENT} className="text-primary-fixed" />
          </span>
          <span className="mt-4 block font-body-lg text-[16px] font-medium uppercase leading-tight tracking-[0.22em] text-white/85 md:mt-6 md:text-[15px]">
            <Words words={LINE_TWO} />{' '}
            <span className="whitespace-nowrap">
              <Words words={['Loktak', 'Lake']} />
            </span>
          </span>
        </m.h1>

        <m.p {...fadeIn(0.9)} className="mx-auto mt-5 max-w-xl font-body-lg text-[15px] leading-relaxed text-white/75 md:mt-6 md:text-[17px]">
          Sleep among the phumdis on the world&apos;s only floating lake. Pick a date, choose a day or night stay, and reserve
          with a small advance.
        </m.p>

        <m.div {...fadeIn(1.1)} className="mt-7 flex w-full justify-center md:mt-10">
          <HeroSearch />
        </m.div>

        {chips.length > 0 && (
          <m.ul {...fadeIn(1.3)} className="mt-5 flex flex-wrap justify-center gap-1.5 md:mt-8 md:gap-3" aria-label="phumdix.in at a glance">
            {chips.map((chip) => (
              <li
                key={chip.icon}
                className="inline-flex items-center gap-1.5 px-2 py-1 font-body-md text-[12px] font-medium text-white/85 md:gap-2 md:px-3 md:text-[14px] [&:not(:last-child)]:after:ml-3 [&:not(:last-child)]:after:text-white/30 [&:not(:last-child)]:after:content-['·'] md:[&:not(:last-child)]:after:ml-5"
              >
                <span className="material-symbols-outlined text-[16px] text-primary-fixed md:text-[18px]" aria-hidden="true">{chip.icon}</span>
                <span>{chip.node}</span>
              </li>
            ))}
          </m.ul>
        )}
      </m.div>

      {/* Scroll cue */}
      <m.div style={{ opacity: contentOpacity }} className="absolute inset-x-0 bottom-5 hidden justify-center md:flex">
        <m.button
          type="button"
          onClick={scrollNext}
          {...fadeIn(1.6)}
          className="flex flex-col items-center gap-1 rounded-full px-3 py-1 text-white/75 transition-colors hover:text-white"
          aria-label="Scroll to explore"
        >
          <span className="font-label-sm text-[11px] uppercase tracking-[0.2em]">Explore</span>
          <span className="material-symbols-outlined animate-scroll-cue text-[22px]">keyboard_arrow_down</span>
        </m.button>
      </m.div>
    </section>
  );
}
