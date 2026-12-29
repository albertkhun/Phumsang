import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LazyMotion, MotionConfig, domAnimation, m, useReducedMotion, useScroll, useTransform } from 'motion/react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import SeeAllCard from '../components/common/SeeAllCard';
import BannerCarousel from '../components/home/BannerCarousel';
import CategoryStrip from '../components/home/CategoryStrip';
import CinematicHero from '../components/home/CinematicHero';
import FoundingPartnerBanner from '../components/home/FoundingPartnerBanner';
import HowItWorks from '../components/home/HowItWorks';
import PhumdiRings from '../components/home/PhumdiRings';
import { Reveal, Stagger, StaggerItem } from '../components/home/Reveal';
import { listHomestays, listBanners } from '../api/homestayApi';
import useFavorites from '../hooks/useFavorites';
import useSeo from '../hooks/useSeo';
import { HOME_SEO } from '../../seo/homestaySeo.js';
import { getPublicConfig } from '../api/configApi';

// The Founding Partner banner shows while fewer homestays than this are live.
const MIN_HOMESTAYS = 1;

// Homestay cards shown in each homepage row; the rest are on /explore.
const FEATURED_LIMIT = 6;

// Cards in one line of the desktop grid.
const GRID_COLUMNS = 3;

// Second row: homestays missing from the first row lead, in random order. Any
// places left go to the first row's homestays in reverse, so the one with the
// highest priority there comes last here.
function secondRow(featured, random) {
  const shown = new Set(featured.map((h) => h._id));
  return [...random.filter((h) => !shown.has(h._id)), ...[...featured].reverse()].slice(0, FEATURED_LIMIT);
}

// Third row: whoever the rows above favour least. Homestays missing from them
// lead, then those shown in fewer rows, then those placed further back. Equal
// ones keep the random order.
function thirdRow(rowsAbove, random, count) {
  const seen = new Map(); // id → { times, place }
  rowsAbove.forEach((row) =>
    row.forEach((h, i) => {
      const { times, place } = seen.get(h._id) || { times: 0, place: 0 };
      seen.set(h._id, { times: times + 1, place: place + i });
    })
  );
  const all = [...new Map([...random, ...rowsAbove.flat()].map((h) => [h._id, h])).values()];
  const rank = (h) => seen.get(h._id) || { times: 0, place: 0 };
  return all.sort((a, b) => rank(a).times - rank(b).times || rank(b).place - rank(a).place).slice(0, count);
}

const WHY = [
  { icon: 'verified', title: 'Curated Destinations', text: 'Every stay and destination is reviewed by our team before it goes live.' },
  { icon: 'bolt', title: 'Easy Booking', text: 'Book in a few taps with a secure advance payment and no hidden fees.' },
  { icon: 'favorite', title: 'Closer to Nature', text: 'From the floating phumdis of Loktak Lake to peaceful retreats, every place puts nature first.' },
];

function SectionHeading({ eyebrow, title, text, action }) {
  return (
    <Reveal className="mb-8 flex items-end justify-between gap-4 md:mb-12">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
        <h2 className="font-headline-md text-[32px] font-bold leading-[1.1] tracking-[-0.02em] text-on-surface md:text-[48px]">{title}</h2>
        {text && <p className="mt-3 font-body-md text-[15px] text-on-surface-variant md:text-[17px]">{text}</p>}
      </div>
      {action}
    </Reveal>
  );
}

// Mobile: a swipeable row of homestay cards ending in "See all".
function SwipeRow({ homestays, favoriteIds, onToggleFavorite }) {
  return (
    <Stagger className="-mx-margin-mobile flex snap-x snap-mandatory scroll-px-margin-mobile gap-4 overflow-x-auto px-margin-mobile pb-3 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      {homestays.map((homestay) => (
        <StaggerItem key={homestay._id} className="w-[80vw] max-w-[340px] flex-shrink-0 snap-start">
          <HomestayCard homestay={homestay} isFavorite={favoriteIds.has(homestay._id)} onToggleFavorite={onToggleFavorite} />
        </StaggerItem>
      ))}
      <StaggerItem className="w-[42vw] max-w-[180px] flex-shrink-0 snap-start">
        <SeeAllCard />
      </StaggerItem>
    </Stagger>
  );
}

// Desktop: a grid of homestay cards. `oneLine` drops the card that would
// start a second line where the grid has two columns.
function StaysGrid({ homestays, favoriteIds, onToggleFavorite, oneLine = false }) {
  return (
    <Stagger className={`hidden gap-x-6 gap-y-10 md:grid md:grid-cols-2 lg:grid-cols-3 ${oneLine ? 'mt-10' : ''}`}>
      {homestays.map((homestay, i) => (
        <StaggerItem key={homestay._id} className={oneLine && i > 1 ? 'hidden lg:block' : ''}>
          <HomestayCard homestay={homestay} isFavorite={favoriteIds.has(homestay._id)} onToggleFavorite={onToggleFavorite} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}

// Dark partner card with a slow parallax ring pattern behind it.
function PartnerCta() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const ringsY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-60, 60]);

  return (
    <section className="mx-auto max-w-container-max px-margin-mobile pb-12 md:px-gutter md:pb-section-padding">
      <Reveal y={40} amount={0.3}>
        <div ref={ref} className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand to-brand-dark text-white">
          <div className="relative overflow-hidden px-6 py-12 md:px-14 md:py-20">
            <m.div style={{ y: ringsY }} className="absolute inset-[-80px_0]" aria-hidden="true">
              <PhumdiRings variant="subtle" />
            </m.div>
            <div className="relative">
              <img
                src="/logo-compact-light.webp"
                alt="PHUMSANG"
                width="1000"
                height="305"
                className="mb-6 h-12 w-auto md:h-16"
              />
              <h2 className="mb-4 font-display-lg-mobile text-[36px] font-bold leading-[1.05] text-white md:text-[52px]">
                Partner with <span className="font-brand font-extrabold">PHUMSANG</span>
              </h2>
              <p className="mb-8 max-w-md font-body-lg text-[16px] text-white/90 md:text-body-lg">
                Have a homestay, resort or nature destination? List your property on PHUMSANG and connect with travellers
                looking for their next getaway.
              </p>
              <Link
                to="/become-partner"
                className="group inline-flex items-center gap-2 rounded-md bg-white px-8 py-3.5 font-body-md text-sm font-bold text-brand transition-colors hover:bg-orange-50 sm:text-base"
              >
                Become a Partner
                <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1">arrow_forward</span>
              </Link>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default function Home() {
  useSeo(HOME_SEO);

  const [homestays, setHomestays] = useState([]);
  const [randomStays, setRandomStays] = useState([]);
  const [homestayCount, setHomestayCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [banners, setBanners] = useState([]);
  const [advance, setAdvance] = useState(0);

  useEffect(() => {
    listBanners()
      .then((res) => setBanners(res.data || []))
      .catch(() => setBanners([]));
    // A fresh shuffle on every visit. The second and third rows are hidden if
    // this fails. Three times the row size, so both can still be filled after
    // removing the homestays shown above them.
    listHomestays({ limit: FEATURED_LIMIT * 3, sort: 'random' })
      .then((res) => setRandomStays(res.data.homestays))
      .catch(() => setRandomStays([]));
    getPublicConfig()
      .then((res) => setAdvance(Number(res.data?.advancePerSlot) || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listHomestays({ limit: FEATURED_LIMIT })
      .then((res) => {
        if (cancelled) return;
        setHomestays(res.data.homestays);
        setHomestayCount(res.data.pagination?.total ?? res.data.homestays.length);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { favoriteIds, toggleFavorite: handleToggleFavorite } = useFavorites();

  const cardProps = { favoriteIds, onToggleFavorite: handleToggleFavorite };
  const secondStays = secondRow(homestays, randomStays);

  const hasBanners = banners.length > 0;
  const noStays = !loading && !error && homestays.length === 0;
  // Keep recruiting partners until enough homestays are live.
  const showPartnerOffer = !loading && !error && homestayCount < MIN_HOMESTAYS;

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-on-background antialiased">
          <Header overlay />

          <main className="flex-grow pb-24 md:pb-0">
            <CinematicHero homestayCount={homestayCount} advance={advance} nextId={hasBanners ? 'offers' : 'stays'} />

            {/* Offers & new stays — Admin → Banner Management. Hidden when none is live. */}
            {hasBanners && (
              <section id="offers" className="mx-auto max-w-container-max scroll-mt-24 px-margin-mobile pt-12 md:px-gutter md:pt-section-padding">
                <SectionHeading eyebrow="Offers & new stays" title="What's new on PHUMSANG" />
                <Reveal y={40} delay={0.05}>
                  <BannerCarousel banners={banners} variant="framed" />
                </Reveal>
              </section>
            )}

            {/* Featured homestays */}
            <section id="stays" className="mx-auto max-w-container-max scroll-mt-24 px-margin-mobile py-12 md:px-gutter md:pt-section-padding md:pb-6">
              <Reveal as="p" className="eyebrow mb-5 md:mb-4">Featured stays</Reveal>
              <CategoryStrip />

              {noStays ? (
                <FoundingPartnerBanner />
              ) : (
                <>
                  <SectionHeading
                    title="Explore Destinations"
                    text="Discover beautiful stays and destinations for your next getaway."
                    action={
                      <Link
                        to="/explore"
                        className="group hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-outline-variant px-5 py-2.5 font-body-md text-[14px] font-semibold text-on-surface transition-colors hover:border-on-surface/40 hover:bg-surface-bright md:flex"
                      >
                        View all
                        <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">arrow_forward</span>
                      </Link>
                    }
                  />

                  {loading && (
                    <div className="-mx-margin-mobile flex gap-4 overflow-x-hidden px-margin-mobile md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:px-0 lg:grid-cols-3">
                      {Array.from({ length: FEATURED_LIMIT }, (_, i) => (
                        <div key={i} className="min-w-[82vw] animate-pulse md:min-w-0">
                          <div className="aspect-[4/3] rounded-lg bg-surface-container md:aspect-[5/4]" />
                          <div className="space-y-3 px-1 pt-4">
                            <div className="h-5 w-3/4 rounded bg-surface-container" />
                            <div className="h-4 w-full rounded bg-surface-container" />
                            <div className="h-4 w-full rounded bg-surface-container" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!loading && error && <p className="py-12 text-center font-body-md text-body-md text-error">{error}</p>}

                  {!loading && !error && homestays.length > 0 && (
                    <>
                      <SwipeRow homestays={homestays} {...cardProps} />
                      <StaysGrid homestays={homestays} {...cardProps} />
                    </>
                  )}

                  {/* Mobile: random picks with the first row's homestays last, then
                      the homestays those two rows favour least */}
                  {!loading && !error && randomStays.length > 0 && (
                    <div className="mt-6 space-y-6 md:hidden">
                      <SwipeRow homestays={secondStays} {...cardProps} />
                      <SwipeRow homestays={thirdRow([homestays, secondStays], randomStays, FEATURED_LIMIT)} {...cardProps} />
                    </div>
                  )}

                  {/* Desktop: a third line, once the featured homestays fill two */}
                  {!loading && !error && randomStays.length > 0 && homestays.length === FEATURED_LIMIT && (
                    <StaysGrid homestays={thirdRow([homestays], randomStays, GRID_COLUMNS)} oneLine {...cardProps} />
                  )}

                  <div className="mt-6 text-center md:hidden">
                    <Link
                      to="/explore"
                      className="btn-ghost text-[14px]"
                    >
                      View all destinations
                    </Link>
                  </div>

                  {showPartnerOffer && (
                    <div className="mt-10">
                      <FoundingPartnerBanner />
                    </div>
                  )}
                </>
              )}
            </section>

            <HowItWorks advance={advance} />

            {/* Why PHUMSANG */}
            <section className="mx-auto max-w-container-max px-margin-mobile pb-12 md:px-gutter md:pb-section-padding">
              <div className="grid gap-10 border-t border-outline-variant pt-12 md:grid-cols-12 md:gap-8 md:pt-16">
                <Reveal className="md:col-span-4">
                  <p className="eyebrow mb-4">Why PHUMSANG</p>
                  <h2 className="font-headline-md text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-on-surface md:text-[40px]">
                    Made for <span className="text-primary">nature lovers.</span>
                  </h2>
                </Reveal>
                <Stagger as="ol" className="grid gap-8 md:col-span-8 md:grid-cols-3 md:gap-8" amount={0.3}>
                  {WHY.map((item, i) => (
                    <StaggerItem as="li" key={item.title} className="flex gap-4 md:flex-col md:gap-0">
                      <m.span
                        variants={{ hidden: { y: 12, opacity: 0 }, show: { y: 0, opacity: 1, transition: { duration: 0.6, delay: 0.1 } } }}
                        className="text-[44px] font-display font-bold leading-none text-tertiary/80 md:mb-5 md:text-[56px]"
                      >
                        {String(i + 1).padStart(2, '0')}
                      </m.span>
                      <div>
                        <h3 className="mb-2 flex items-center gap-2 font-body-lg text-[17px] font-semibold text-on-surface">
                          <span className="material-symbols-outlined text-[20px] text-primary">{item.icon}</span>
                          {item.title}
                        </h3>
                        <p className="font-body-md text-[15px] text-on-surface-variant">{item.text}</p>
                      </div>
                    </StaggerItem>
                  ))}
                </Stagger>
              </div>
            </section>

            <PartnerCta />
          </main>

          <Footer />
          <div className="h-16 md:hidden" />
          <BottomNav />
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}