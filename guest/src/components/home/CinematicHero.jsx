import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, m, useReducedMotion, useScroll, useTransform } from 'motion/react';
import PhumdiRings from './PhumdiRings';
import HeroSearch from './HeroSearch';
import { EASE_OUT } from './Reveal';
import HeroModeToggle from './HeroModeToggle';
import useHeroMode from './useHeroMode';

// Full-screen opening section of the guest homepage.
// Layers (back to front): drifting lake photo with scroll parallax → colour
// wash → moving mist → floating phumdi rings → headline, search and live stats.
// As the page scrolls, the photo moves slower than the page and the content
// lifts and fades. Everything is still under "reduce motion".

const LINE_ONE = ['Where', 'the', 'lake'];
const LINE_ONE_ACCENT = ['becomes', 'your', 'home.'];
const LINE_TWO = ['Floating', 'homestays.'];
const LINE_TWO_END = ['Timeless', 'experiences.'];

const headline = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } } };
const word = { hidden: { y: '110%' }, show: { y: '0%', transition: { duration: 0.8, ease: EASE_OUT } } };

function Word({ children, className = '' }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.2em] align-bottom">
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

// Tailwind's md breakpoint: from here up the hero photo is pinned to the screen.
const DESKTOP_QUERY = '(min-width: 768px)';

function useIsDesktop() {
  const [desktop, setDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e) => setDesktop(e.matches);
    setDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return desktop;
}

export default function CinematicHero({ homestayCount, advance, nextId }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const desktop = useIsDesktop();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  // Mobile: the photo drifts slower than the page (parallax). Desktop: the
  // photo is fixed to the screen and the content scrolls over it.
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', reduce || desktop ? '0%' : '20%']);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -90]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.7], [1, reduce ? 1 : 0]);
  const shade = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 0.5]);
  const [mode, setMode] = useHeroMode();
  const night = mode === 'night';
  const fade = { duration: reduce ? 0 : 1.2, ease: EASE_OUT };

  const chips = [
    homestayCount > 0 && { icon: 'cottage', node: <><CountUp value={homestayCount} /> floating {homestayCount === 1 ? 'homestay' : 'homestays'}</> },
    { icon: 'routine', node: 'Day & night stays' },
    advance > 0 && { icon: 'lock', node: <><CountUp value={advance} prefix="₹" /> advance to book</> },
  ].filter(Boolean);

  const scrollNext = () => document.getElementById(nextId)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });

  return (
    // z-20 keeps the search dropdowns above the sections below the hero.
    // Mobile: content-sized like the YumVR hero (py-16, 30px title); desktop: full-screen.
    <section ref={ref} className="relative z-20 flex items-center pt-[72px] md:min-h-[max(700px,100vh)]">
      {/* Backdrop. On desktop the photo layer is position:fixed (pinned to the
          screen); clip-path, unlike overflow, also clips fixed children, so the
          photo only shows behind the hero and is gone once it scrolls away. */}
      <div className="absolute inset-0 overflow-hidden bg-inverse-surface md:[clip-path:inset(0)]" aria-hidden="true">
        {/* Sunrise and moonlight photos stacked; the toggle crossfades them. */}
        <m.div style={{ y: bgY }} className="absolute inset-x-0 -top-[4%] h-[118%] md:fixed md:inset-0 md:h-screen">
          <m.img
            src="/hero-loktak-day.jpg"
            alt=""
            fetchpriority="high"
            initial={false}
            animate={{ opacity: night ? 0 : 1 }}
            transition={fade}
            className="animate-kenburns absolute inset-0 h-full w-full object-cover object-[68%_50%] md:object-center"
          />
          {/* Low priority so it doesn't compete with the day photo, but loaded
              up front so switching to night is instant. */}
          <m.img
            src="/hero-loktak-night.jpg"
            alt=""
            fetchpriority="low"
            initial={false}
            animate={{ opacity: night ? 1 : 0 }}
            transition={fade}
            className="animate-kenburns absolute inset-0 h-full w-full object-cover object-[68%_50%] md:object-center"
          />
        </m.div>
        {/* Day: darker top so white text reads over the bright sky, plus a warm sunrise glow. */}
        <m.div initial={false} animate={{ opacity: night ? 0 : 1 }} transition={fade} className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(17,24,39,0.6)] via-[rgba(17,24,39,0.3)] to-[rgba(17,24,39,0.9)]" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(ellipse_at_50%_120%,rgba(181,80,42,0.35),transparent_65%)]" />
        </m.div>
        {/* Night: the photo is already dark, so a lighter wash and a cool moonlight glow. */}
        <m.div initial={false} animate={{ opacity: night ? 1 : 0 }} transition={fade} className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(10,15,30,0.35)] via-transparent to-[rgba(10,15,30,0.85)]" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(ellipse_at_50%_120%,rgba(120,150,210,0.18),transparent_65%)]" />
        </m.div>
        <div className="animate-mist absolute -left-1/4 top-[18%] h-[45%] w-[90%] rounded-full bg-[radial-gradient(closest-side,rgba(251,247,240,0.18),transparent)] blur-2xl" />
        <div className="animate-mist absolute -right-1/4 bottom-[12%] h-[40%] w-[80%] rounded-full bg-[radial-gradient(closest-side,rgba(246,207,181,0.14),transparent)] blur-2xl [animation-delay:-9s] [animation-direction:alternate-reverse]" />
        <PhumdiRings variant="hero" />
        <m.div style={{ opacity: shade }} className="absolute inset-0 bg-[#111827]" />
      </div>

      {/* Content */}
      <m.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="relative mx-auto flex w-full max-w-container-max flex-col items-center px-4 py-16 text-center text-on-primary md:px-gutter md:py-16"
      >
        <m.span
          {...fadeIn(0.05)}
          className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 font-label-sm text-xs font-medium uppercase tracking-[0.12em] backdrop-blur-md md:mb-8 md:text-[11px] md:tracking-[0.2em]"
        >
          <span className="material-symbols-outlined text-[14px] text-primary-fixed md:text-[16px]">location_on</span>
          Loktak Lake · Manipur
        </m.span>

        <m.h1 variants={headline} initial="hidden" animate="show" className="max-w-4xl">
          <span className="block font-display-lg text-3xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl md:text-[80px] md:leading-[1] md:tracking-[-0.035em]">
            <Words words={LINE_ONE} />{' '}
            <span className="block">
              <Words words={LINE_ONE_ACCENT} className="text-brand-gradient" />
            </span>
          </span>
          <span className="mt-2 block font-body-lg text-[11px] font-medium uppercase leading-tight tracking-[0.2em] text-white/85 md:mt-6 md:text-[15px] md:tracking-[0.22em]">
            <span className="inline-block">
              <Words words={LINE_TWO} />
            </span>{' '}
            <span className="inline-block">
              <Words words={LINE_TWO_END} />
            </span>
          </span>
        </m.h1>

        <m.p {...fadeIn(0.9)} className="mx-auto mt-4 max-w-lg font-body-lg text-sm leading-relaxed text-white/80 md:mt-6 md:max-w-xl md:text-[17px]">
          Discover the extraordinary beauty of Loktak Lake. Find unique floating stays, experience local hospitality, and
          make memories beyond the ordinary.
        </m.p>

        <m.div {...fadeIn(1)} className="mt-6 flex flex-wrap justify-center gap-3 md:mt-8">
          <Link to="/explore" className="rounded-full bg-primary px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark md:text-base">
            Explore stays
          </Link>
          <Link to="/map" className="rounded-full border border-white/60 bg-white/10 px-7 py-3 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/25 md:text-base">
            Discover Loktak
          </Link>
        </m.div>

        <m.div {...fadeIn(1.1)} className="mt-6 flex w-full justify-center md:mt-8">
          <HeroSearch />
        </m.div>

        {chips.length > 0 && (
          <m.ul {...fadeIn(1.3)} className="mt-8 hidden flex-wrap justify-center gap-3 md:flex" aria-label="phumdix.in at a glance">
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

      {/* YumVR's wave into the page (mobile) */}
      <svg
        viewBox="0 0 1440 60"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[-1px] w-full md:hidden"
      >
        <path d="M0 60L1440 60L1440 30C1200 60 900 0 720 20C540 40 240 0 0 30L0 60Z" fill="#f9fafb" />
      </svg>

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

      {/* Day / night switch (glass pill), fades out with the content on scroll */}
      <m.div style={{ opacity: contentOpacity }} className="absolute right-4 top-[84px] z-10 md:bottom-6 md:right-6 md:top-auto">
        <m.div {...fadeIn(1.4)}>
          <HeroModeToggle mode={mode} onChange={setMode} />
        </m.div>
      </m.div>
    </section>
  );
}