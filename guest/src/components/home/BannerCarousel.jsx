import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { cldUrl } from '../../utils/image';

// Homepage marketing carousel, managed in Admin → Banner Management.
// Slides right-to-left every 3 s, loops, swipes on touch, pauses while hovered,
// and every slide links to its banner's destination.

const chipFor = (b) =>
  ({
    new_homestay: 'New on phumsang.in',
    homestay_offer: 'Special offer',
    festival_offer: b.festivalName ? `${b.festivalName} offer` : 'Festival offer',
    promo_code: 'Promo code',
    instagram: 'Instagram',
    apply_partner: 'For homestay owners',
  })[b.type] || '';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// variant: 'full' (edge to edge) or 'framed' (rounded card inside a page section).
export default function BannerCarousel({ banners, variant = 'full' }) {
  const framed = variant === 'framed';
  const many = banners.length > 1;
  const plugins = useMemo(
    () => (many && !prefersReducedMotion() ? [Autoplay({ delay: 3000, stopOnMouseEnter: true, stopOnInteraction: false })] : []),
    [many]
  );
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: many, align: 'start' }, plugins);
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const canAutoplay = plugins.length > 0;

  // ui-ux-pro-max (auto-rotation-controls): user can pause; keyboard focus inside also stops rotation.
  const setAutoplay = useCallback(
    (run) => {
      const ap = emblaApi?.plugins().autoplay;
      if (!ap) return;
      if (run) ap.play();
      else ap.stop();
    },
    [emblaApi]
  );
  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    setAutoplay(!next);
  };

  useEffect(() => {
    if (!emblaApi) return undefined;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi]);

  // Manual navigation restarts the 3-second timer.
  const go = useCallback(
    (fn) => {
      if (!emblaApi) return;
      fn(emblaApi);
      if (!paused) emblaApi.plugins().autoplay?.reset();
    },
    [emblaApi, paused]
  );

  return (
    <section
      className={`relative w-full ${framed ? 'overflow-hidden rounded-2xl shadow-card md:rounded-lg' : ''}`}
      aria-roledescription="carousel"
      aria-label="phumsang.in offers"
      onFocus={() => setAutoplay(false)}
      onBlur={(e) => {
        if (!paused && !e.currentTarget.contains(e.relatedTarget)) setAutoplay(true);
      }}
    >
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex touch-pan-y">
          {banners.map((b, i) => (
            <div
              key={b._id}
              className="relative min-w-0 flex-[0_0_100%]"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${banners.length}`}
            >
              <Slide banner={b} framed={framed} />
            </div>
          ))}
        </div>
      </div>

      {many && (
        <>
          <button
            type="button"
            onClick={() => go((e) => e.scrollPrev())}
            aria-label="Previous banner"
            className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-bright/85 text-on-surface shadow-md backdrop-blur transition hover:bg-surface-bright md:flex"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <button
            type="button"
            onClick={() => go((e) => e.scrollNext())}
            aria-label="Next banner"
            className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-bright/85 text-on-surface shadow-md backdrop-blur transition hover:bg-surface-bright md:flex"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
          <div className={`absolute left-0 right-0 flex items-center justify-center gap-1 ${framed ? 'bottom-3 md:bottom-4' : 'bottom-12 md:bottom-[72px]'}`}>
            {canAutoplay && (
              <button
                type="button"
                onClick={togglePause}
                aria-label={paused ? 'Play banner rotation' : 'Pause banner rotation'}
                aria-pressed={paused}
                className="mr-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-colors hover:bg-black/45"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{paused ? 'play_arrow' : 'pause'}</span>
              </button>
            )}
            {banners.map((b, i) => (
              <button
                key={b._id}
                type="button"
                onClick={() => go((e) => e.scrollTo(i))}
                aria-label={`Go to banner ${i + 1}`}
                aria-current={selected === i}
                className="group/dot flex h-8 min-w-[24px] items-center justify-center px-1"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${selected === i ? 'w-8 bg-white' : 'w-1.5 bg-white/50 group-hover/dot:bg-white/80'}`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Slide({ banner: b, framed }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const cta = b.cta || {};
  const href = cta.href || null;
  const external = cta.kind === 'external';

  // The whole slide is clickable when it has a destination.
  const openSlide = () => {
    if (!href) return;
    if (external) window.open(href, '_blank', 'noopener');
    else navigate(href);
  };

  const copyCode = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(cta.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const button =
    cta.kind === 'copy' ? (
      <button type="button" onClick={copyCode} className="rounded-full bg-surface-bright px-6 py-3 font-semibold text-on-surface shadow-md transition hover:bg-primary-fixed">
        {copied ? 'Code copied!' : b.buttonText}
      </button>
    ) : external ? (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="rounded-full bg-surface-bright px-6 py-3 font-semibold text-on-surface shadow-md transition hover:bg-primary-fixed"
      >
        {b.buttonText}
      </a>
    ) : href ? (
      <Link to={href} onClick={(e) => e.stopPropagation()} className="rounded-full bg-surface-bright px-6 py-3 font-semibold text-on-surface shadow-md transition hover:bg-primary-fixed">
        {b.buttonText}
      </Link>
    ) : null;

  return (
    <div
      onClick={openSlide}
      className={`relative w-full overflow-hidden bg-inverse-surface ${framed ? 'h-[440px] md:h-[460px]' : 'h-[480px] md:h-[560px]'} ${href ? 'cursor-pointer' : ''}`}
    >
      <picture>
        {b.mobileImage?.url && <source media="(max-width: 767px)" srcSet={cldUrl(b.mobileImage.url, 800)} />}
        <img src={cldUrl(b.image?.url, 1600)} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" draggable="false" />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-t from-[rgba(17,24,39,0.9)] via-[rgba(17,24,39,0.45)] to-[rgba(17,24,39,0.1)] md:bg-gradient-to-r md:from-[rgba(17,24,39,0.85)] md:via-[rgba(17,24,39,0.45)] md:to-transparent" />
      <div
        className={`relative mx-auto flex h-full max-w-container-max flex-col justify-end text-on-primary md:justify-center ${
          framed ? 'px-6 pb-14 md:px-16 md:pb-6' : 'px-margin-mobile pb-24 md:px-gutter md:pb-16'
        }`}
      >
        <div className="max-w-xl">
          <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 font-label-sm text-[11px] uppercase tracking-[0.16em] text-on-tertiary">
            {chipFor(b)}
          </span>
          <h2 className="mt-4 font-display-lg-mobile text-display-lg-mobile md:font-display-lg md:text-[52px]">{b.title}</h2>
          {b.subtitle && <p className="mt-2 font-body-lg text-[15px] text-on-primary/90 md:text-body-lg">{b.subtitle}</p>}
          {b.offerDetails && <p className="mt-2 font-semibold text-primary-fixed">{b.offerDetails}</p>}
          {cta.code && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-white/70 px-3 py-1.5 font-mono text-sm tracking-wider">
              <span className="material-symbols-outlined text-[18px]">sell</span>
              {cta.code}
            </p>
          )}
          {button && <div className="mt-5 flex flex-wrap items-center gap-3">{button}</div>}
        </div>
      </div>
    </div>
  );
}
