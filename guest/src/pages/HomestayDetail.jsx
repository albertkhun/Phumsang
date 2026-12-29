import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { getHomestayById, getAvailability } from '../api/homestayApi';
import {
  listFavoriteIds,
  addFavorite,
  removeFavorite,
} from '../api/favoriteApi';
import { getAmenityIcon } from '../utils/amenityIcons';
import { EmptyState } from '../components/common/PageBits';
import ProBadge from '../components/common/ProBadge';
import OfferBadge, { DiscountMeta } from '../components/common/OfferBadge';
import { priceFor, chargeText, hostName } from '../utils/homestay';
import { formatTime, stayWindow } from '../utils/stayTimes';
import AreaMap from '../components/common/AreaMap';
import MoreHomestays from '../components/common/MoreHomestays';
import MiniCalendar from '../components/common/MiniCalendar';
import { useAuth } from '../context/AuthContext';
import { cldUrl } from '../utils/image';
import useSeo from '../hooks/useSeo';
import { homestaySeo, homestayPath } from '../../seo/homestaySeo.js';

const DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DATE_STRIP_LENGTH = 13;

// Local-date formatting (toISOString is UTC and shifts the day for IST users)
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const isFree = (status) => status !== 'booked' && status !== 'closed';

// Why a stay can't be booked online, shown on its card and on the Book button.
// null when it is free.
function blockedLabelFor(status, cutoff) {
  if (isFree(status)) return null;
  if (cutoff) return 'Closed for today';
  return status === 'booked' ? 'Sold out' : 'Not available';
}

function buildDateStrip(startDate, length) {
  const dates = [];

  for (let i = 0; i < length; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    dates.push(d);
  }

  return dates;
}

// Opening another homestay from this page starts fresh: first photo, day stay,
// no error left over from the previous one.
export default function HomestayDetail() {
  const { slug } = useParams();
  return <HomestayDetailPage key={slug} slug={slug} />;
}

// slug: what the address has, a homestay's current or old name, or its id.
function HomestayDetailPage({ slug }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [homestay, setHomestay] = useState(null);
  const id = homestay?._id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useSeo(homestay && homestaySeo(homestay));
  const [isFavorite, setIsFavorite] = useState(false);

  const [availability, setAvailability] = useState({});
  const mountedRef = useRef(true);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedType, setSelectedType] = useState('day');
  const [showCalendar, setShowCalendar] = useState(false);
  const [showStaySheet, setShowStaySheet] = useState(false); // mobile date + stay type picker

  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showFullDescription, setShowFullDescription] = useState(false);

  const touchStartXRef = useRef(null);

  const staySheetRef = useRef(null);

  const dateStrip = useMemo(
    () => buildDateStrip(new Date(), DATE_STRIP_LENGTH),
    []
  );

  /* ============================================================
     LOAD HOMESTAY
     ============================================================ */
  useEffect(() => {
    let cancelled = false;

    setLoading(true);

    getHomestayById(slug)
      .then((res) => {
        if (cancelled) return;
        // Opened by an id or an old name: move to the current address, which
        // loads the page.
        if (res.data.slug && res.data.slug !== slug) {
          navigate({ pathname: homestayPath(res.data), search: location.search, hash: location.hash }, { replace: true });
          return;
        }
        setHomestay(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // The address only changes together with the slug.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  /* ============================================================
     AVAILABILITY
     ============================================================ */
  // Adds the availability of these dates to what is already loaded. A failed
  // request is tried twice more, since without it every date looks free.
  // (Checkout always checks again on the server.)
  const loadAvailability = useCallback(async (from, to) => {
    for (let attempt = 0; mountedRef.current; attempt += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const res = await getAvailability(slug, from, to);
        const map = {};
        (res.data.slots || []).forEach((s) => {
          map[s.date] = {
            day: s.day?.status || 'available',
            night: s.night?.status || 'available',
            // Too close to check-in to book online (not taken).
            dayCutoff: s.day?.reason === 'cutoff',
            nightCutoff: s.night?.reason === 'cutoff',
          };
        });
        if (mountedRef.current) setAvailability((prev) => ({ ...prev, ...map }));
        return map;
      } catch (err) {
        const refused = err.statusCode >= 400 && err.statusCode < 500 && err.statusCode !== 429;
        if (refused || attempt >= 2) return null;
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => { setTimeout(resolve, 1500 * (attempt + 1)); });
      }
    }
    return null;
  }, [slug]);

  useEffect(() => {
    mountedRef.current = true;
    loadAvailability(toISODate(dateStrip[0]), toISODate(dateStrip[dateStrip.length - 1])).then((map) => {
      if (!map || !mountedRef.current) return;
      const firstOpen = dateStrip.find((d) => {
        const status = map[toISODate(d)];
        return !status || isFree(status.day) || isFree(status.night);
      });
      // Keep a date the guest already picked while this was loading.
      setSelectedDate((current) => current || toISODate(firstOpen || dateStrip[0]));
    });
    return () => {
      mountedRef.current = false;
    };
  }, [loadAvailability, dateStrip]);

  // Slots close shortly before check-in: check again when the guest comes back
  // to a page left open.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadAvailability(toISODate(dateStrip[0]), toISODate(dateStrip[dateStrip.length - 1]));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadAvailability, dateStrip]);

  // When only one stay type is free on the chosen date, select that one, unless
  // the guest has tapped a stay type for this date (a taken one can be looked at).
  const typePickedRef = useRef(false);
  useEffect(() => {
    typePickedRef.current = false;
  }, [selectedDate]);
  useEffect(() => {
    if (typePickedRef.current) return;
    const status = selectedDate && availability[selectedDate];
    if (!status) return;
    setSelectedType((type) => {
      const other = type === 'day' ? 'night' : 'day';
      return !isFree(status[type]) && isFree(status[other]) ? other : type;
    });
  }, [selectedDate, availability]);

  /* ============================================================
     FAVORITE
     ============================================================ */
  useEffect(() => {
    if (!isAuthenticated || !id) return;

    listFavoriteIds()
      .then((res) => {
        setIsFavorite(res.data.includes(id));
      })
      .catch(() => {});
  }, [isAuthenticated, id]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const next = !isFavorite;

    setIsFavorite(next);

    try {
      if (next) {
        await addFavorite(id);
      } else {
        await removeFavorite(id);
      }
    } catch {
      setIsFavorite(!next);
    }
  };

  /* ============================================================
     BOOK NOW
     ============================================================ */
  // Booking is open to everyone: guests enter their name and phone at
  // checkout, logged-in users book with their profile details.
  const handleBookNow = () => {
    const params = new URLSearchParams({
      homestayId: id,
      date: selectedDate,
      type: selectedType,
    });

    navigate(`/booking/confirm?${params.toString()}`);
  };

  /* ============================================================
     CALENDAR PICKER (any date beyond the date strip)
     ============================================================ */
  const handlePickDate = (date) => {
    const iso = toISODate(date);

    setSelectedDate(iso);
    setShowCalendar(false);

    const inStrip = dateStrip.some((d) => toISODate(d) === iso);

    // Dates outside the strip have no availability loaded yet
    if (!inStrip) loadAvailability(iso, iso);
  };

  /* ============================================================
     MOBILE STAY SHEET (opened from the bottom booking bar)
     ============================================================ */
  useEffect(() => {
    if (!showStaySheet) return undefined;

    // Keep the page behind still.
    staySheetRef.current?.focus({ preventScroll: true });
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [showStaySheet]);

  // Bring the selected date into view, on opening and after a calendar pick.
  useEffect(() => {
    if (!showStaySheet || showCalendar) return;
    staySheetRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [showStaySheet, showCalendar]);

  // Escape closes the calendar first when it is open on top of the sheet.
  useEffect(() => {
    if (!showStaySheet && !showCalendar) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (showCalendar) setShowCalendar(false);
      else setShowStaySheet(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showStaySheet, showCalendar]);

  /* ============================================================
     LOADING
     ============================================================ */
  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />

        <main className="mx-auto w-full max-w-container-max flex-grow px-margin-mobile pb-bottom-bar pt-[96px] md:px-gutter md:pb-16 md:pt-[112px]">
          <div className="animate-pulse">
            <div className="mb-4 h-3 w-40 rounded bg-surface-container" />
            <div className="mb-8 h-10 w-2/3 rounded bg-surface-container" />
            <div className="h-[280px] rounded-lg bg-surface-container md:h-[500px]" />
            <span className="sr-only">Loading homestay…</span>
          </div>
        </main>

        <Footer />

        <BottomNav />
      </div>
    );
  }

  /* ============================================================
     ERROR
     ============================================================ */
  if (error || !homestay) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />

        <main className="flex flex-grow items-center justify-center px-margin-mobile pb-bottom-bar pt-[112px] md:pb-16">
          <EmptyState
            tone="error"
            icon="travel_explore"
            title="Homestay not found"
            text={error || 'Homestay not found.'}
            actionLabel="Explore homestays"
            actionTo="/explore"
          />
        </main>

        <Footer />

        <BottomNav />
      </div>
    );
  }

  /* ============================================================
     GALLERY
     ============================================================ */
  const gallery = homestay.images || [];
  const allPhotos = [
    homestay.coverImage,
    ...gallery,
  ].filter(Boolean);

  const showPrevPhoto = () => {
    setPhotoIndex((i) =>
      i === 0 ? allPhotos.length - 1 : i - 1
    );
  };

  const showNextPhoto = () => {
    setPhotoIndex((i) =>
      i === allPhotos.length - 1 ? 0 : i + 1
    );
  };

  const openPhotoViewer = () => {
    setPhotoIndex(0);
    setShowAllPhotos(true);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;

    const deltaX =
      e.changedTouches[0].clientX -
      touchStartXRef.current;

    const SWIPE_THRESHOLD = 50;

    if (deltaX > SWIPE_THRESHOLD) {
      showPrevPhoto();
    } else if (deltaX < -SWIPE_THRESHOLD) {
      showNextPhoto();
    }

    touchStartXRef.current = null;
  };

  /* ============================================================
     BOOKING STATUS
     ============================================================ */
  const selectedStatus = selectedDate
    ? availability[selectedDate]
    : null;

  /* ============================================================
     SHARED RENDER HELPERS (plain functions, not components, so the
     date strip keeps its scroll position across re-renders)
     ============================================================ */
  const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');

  const isFullyTaken = (iso) => {
    const status = availability[iso];
    return !!status && !isFree(status.day) && !isFree(status.night);
  };

  const selectedOutsideStrip =
    !!selectedDate && !dateStrip.some((d) => toISODate(d) === selectedDate);

  const pickedDate = selectedOutsideStrip
    ? new Date(`${selectedDate}T00:00:00`)
    : null;

  const renderDateStrip = (compact = false) => (
    <div className={`no-scrollbar flex gap-2 overflow-x-auto pb-2 ${compact ? '[mask-image:linear-gradient(to_right,black_80%,transparent)] pr-8' : '-mx-margin-mobile px-margin-mobile'}`}>
      {dateStrip.map((d) => {
        const iso = toISODate(d);
        const fullyTaken = isFullyTaken(iso);
        const isSelected = selectedDate === iso;

        return (
          <button
            key={iso}
            type="button"
            aria-pressed={isSelected}
            aria-label={
              fullyTaken
                ? `${d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}, ${
                    availability[iso].day === 'booked' && availability[iso].night === 'booked' ? 'sold out' : 'not available'
                  }`
                : undefined
            }
            onClick={() => setSelectedDate(iso)}
            className={`flex flex-shrink-0 flex-col items-center justify-center rounded-md border transition-all ${
              compact ? 'h-[72px] w-[58px]' : 'h-[92px] w-[68px]'
            } ${
              isSelected
                ? 'border-btn bg-btn text-on-primary shadow-soft'
                : fullyTaken
                  ? 'border-outline-variant/50 bg-surface-container-low text-outline line-through'
                  : 'border-outline-variant bg-surface-bright text-on-surface hover:border-on-surface/40'
            }`}
          >
            <span className={`font-label-sm text-[10px] tracking-[0.12em] ${isSelected ? 'text-on-primary/75' : 'text-on-surface-variant'}`}>
              {DAY_LABELS[d.getDay()]}
            </span>
            <span className={`font-display font-bold leading-none ${compact ? 'mt-1 text-[22px]' : 'mt-1.5 text-[26px]'}`}>{d.getDate()}</span>
            {!compact && (
              <span className={`mt-1 text-[11px] ${isSelected ? 'text-on-primary/75' : 'text-on-surface-variant'}`}>
                {d.toLocaleDateString('en-US', { month: 'short' })}
              </span>
            )}
          </button>
        );
      })}

      {/* Calendar tile: pick any other upcoming date */}
      <button
        type="button"
        aria-label="Pick another date"
        aria-pressed={selectedOutsideStrip}
        onClick={() => setShowCalendar(true)}
        className={`flex flex-shrink-0 flex-col items-center justify-center rounded-md border transition-all ${
          compact ? 'h-[72px] w-[58px]' : 'h-[92px] w-[68px]'
        } ${
          selectedOutsideStrip
            ? 'border-btn bg-btn text-on-primary shadow-soft'
            : 'border-outline-variant bg-surface-bright text-on-surface hover:border-on-surface/40'
        }`}
      >
        {pickedDate ? (
          <>
            <span className="font-label-sm text-[10px] tracking-[0.12em] text-on-primary/75">
              {DAY_LABELS[pickedDate.getDay()]}
            </span>
            <span className={`font-display font-bold leading-none ${compact ? 'mt-1 text-[22px]' : 'mt-1.5 text-[26px]'}`}>{pickedDate.getDate()}</span>
            {!compact && (
              <span className="mt-1 text-[11px] text-on-primary/75">
                {pickedDate.toLocaleDateString('en-US', { month: 'short' })}
              </span>
            )}
          </>
        ) : (
          <span className={`material-symbols-outlined ${compact ? 'text-[24px]' : 'text-[28px]'}`}>calendar_month</span>
        )}
      </button>
    </div>
  );

  const stayOptions = [
    { key: 'day', label: 'Day Stay', icon: 'light_mode', price: priceFor(homestay, selectedDate, 'day'), blockedLabel: blockedLabelFor(selectedStatus?.day, selectedStatus?.dayCutoff) },
    { key: 'night', label: 'Night Stay', icon: 'dark_mode', price: priceFor(homestay, selectedDate, 'night'), blockedLabel: blockedLabelFor(selectedStatus?.night, selectedStatus?.nightCutoff) },
  ];
  // Per-person price for the selected date and stay type, discounts included.
  const selectedOption = stayOptions.find((o) => o.key === selectedType);
  const selectedPrice = selectedOption.price;
  const { blockedLabel } = selectedOption;
  const canBook = !!selectedDate && !blockedLabel;

  // Desktop card and mobile sheet. A taken stay turns it grey and says why.
  const renderBookButton = (className = '') => (
    <button
      type="button"
      disabled={!canBook}
      onClick={handleBookNow}
      className={`${blockedLabel ? 'btn bg-surface-container-high text-on-surface-variant disabled:opacity-100' : 'btn-accent'} w-full py-4 text-[16px] ${className}`}
    >
      {blockedLabel || (selectedDate ? `Book ${selectedDateLabel}` : 'Select a date')}
      {canBook && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
    </button>
  );

  const renderStayTypes = () => (
    <div className="grid grid-cols-2 gap-3">
      {stayOptions.map((opt) => {
        const active = selectedType === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={active}
            onClick={() => {
              typePickedRef.current = true;
              setSelectedType(opt.key);
            }}
            className={`relative flex flex-col items-start rounded-md border p-4 text-left transition-all ${
              active
                ? 'border-primary bg-surface-bright shadow-soft ring-1 ring-primary'
                : opt.blockedLabel
                  ? 'border-outline-variant/50 bg-surface-container-low text-outline'
                  : 'border-outline-variant bg-surface-bright hover:border-on-surface/40'
            }`}
          >
            <span
              className={`material-symbols-outlined mb-3 text-[22px] ${
                opt.blockedLabel ? 'text-outline' : opt.key === 'day' ? 'text-tertiary' : 'text-primary'
              }`}
            >
              {opt.icon}
            </span>
            <span className={`font-body-md text-[15px] font-semibold ${opt.blockedLabel ? 'text-outline' : 'text-on-surface'}`}>{opt.label}</span>
            <span className="font-body-md text-[13px] text-on-surface-variant">
              {opt.blockedLabel || <>₹{inr(opt.price.price)} / person</>}
            </span>
            {!opt.blockedLabel && opt.price.discounted && (
              <DiscountMeta originalPrice={opt.price.originalPrice} percentOff={opt.price.percentOff} className="mt-1" />
            )}
            {active && (
              <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                <span className="material-symbols-outlined text-[14px]">check</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  // Day / Night check-in and check-out times, laid out like the Pricing cards.
  const renderStayTimes = () => (
    <div className="card grid max-w-2xl grid-cols-2 divide-x divide-outline-variant/70 overflow-hidden md:gap-4 md:divide-x-0 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:shadow-none md:hover:shadow-none">
      {stayOptions.map((opt) => {
        const hours = stayWindow(homestay.stayTimes, selectedDate, opt.key);
        return (
          <div key={opt.key} className="p-5 md:rounded-2xl md:border md:border-gray-100 md:bg-white md:p-6 md:shadow-sm">
            <p className="flex items-center gap-1.5 font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant md:text-[11px]">
              <span className={`material-symbols-outlined text-[16px] md:text-[18px] ${opt.key === 'day' ? 'text-tertiary' : 'text-primary'}`}>{opt.icon}</span>
              {opt.label}
            </p>
            <dl className="mt-3 space-y-3 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
              {[
                { label: 'Check-in', time: hours.checkInTime },
                { label: 'Check-out', time: hours.checkOutTime, note: opt.key === 'night' && 'next day' },
              ].map((row) => (
                <div key={row.label}>
                  <dt className="font-body-md text-[12px] text-on-surface-variant md:text-[13px]">{row.label}</dt>
                  <dd className="mt-0.5 whitespace-nowrap font-display text-[20px] font-bold leading-tight text-on-surface md:text-[22px]">
                    {formatTime(row.time)}
                    {row.note && <span className="block font-body-md text-[12px] font-normal text-on-surface-variant">{row.note}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
    </div>
  );

  // Kitchen use charge for the selected date, owner / Phumsang offers included.
  const kitchenPrice = priceFor(homestay, selectedDate, 'kitchen');

  const renderExtras = () =>
    (homestay.kitchenCharge > 0 || homestay.boatPickupCharge > 0) && (
      <div className="rounded-md bg-surface-container-low p-4">
        <p className="font-body-md text-[14px] font-semibold text-on-surface">Optional charges</p>
        <p className="mb-3 font-body-md text-[12px] text-on-surface-variant">Not included in the booking total.</p>
        <dl className="space-y-2 font-body-md text-[14px]">
          {homestay.kitchenCharge > 0 && (
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px]">skillet</span>
                Kitchen usage
              </dt>
              <dd className="text-right">
                <span className="font-semibold text-on-surface">{chargeText(kitchenPrice.price)}</span>
                {kitchenPrice.discounted && (
                  <DiscountMeta
                    originalPrice={kitchenPrice.originalPrice}
                    percentOff={kitchenPrice.percentOff}
                    className="mt-0.5 justify-end"
                  />
                )}
              </dd>
            </div>
          )}
          {homestay.boatPickupCharge > 0 && (
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px]">sailing</span>
                Boat pickup &amp; drop
              </dt>
              <dd className="font-semibold text-on-surface">₹{inr(homestay.boatPickupCharge)}</dd>
            </div>
          )}
        </dl>
      </div>
    );

  const renderFavorite = (overPhoto = false) => (
    <button
      type="button"
      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={isFavorite}
      onClick={handleToggleFavorite}
      className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition-all active:scale-90 ${
        overPhoto
          ? isFavorite
            ? 'bg-surface-bright text-tertiary shadow-sm'
            : 'bg-black/30 text-white backdrop-blur-md'
          : isFavorite
            ? 'border border-tertiary/40 bg-tertiary-container text-tertiary'
            : 'border border-outline-variant bg-surface-bright text-on-surface hover:border-on-surface/40'
      }`}
    >
      <span className={`material-symbols-outlined ${isFavorite ? 'filled' : ''}`}>favorite</span>
    </button>
  );

  const SectionTitle = ({ eyebrow, children }) => (
    <div className="mb-5">
      {eyebrow && <p className="mb-1 text-[14px] text-tertiary font-bold">{eyebrow}</p>}
      <h2 className="font-headline-md text-[24px] font-bold leading-tight text-on-surface md:text-[28px]">{children}</h2>
    </div>
  );

  const facts = [
    { icon: 'verified', label: 'Verified stay' },
    homestay.maxGuests && { icon: 'group', label: `Up to ${homestay.maxGuests} guests` },
    homestay.rooms && { icon: 'bed', label: `${homestay.rooms} ${homestay.rooms === 1 ? 'room' : 'rooms'}` },
  ].filter(Boolean);

  const selectedDateLabel = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />

      <main className="flex-grow pb-bottom-bar pt-[72px] md:pb-0">
        {/* ======================================================
            MOBILE
            ====================================================== */}
        <div className="md:hidden">
          {/* Full-bleed gallery */}
          <div
            className="relative aspect-[4/3.4] w-full overflow-hidden bg-surface-container"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <img
              src={cldUrl(allPhotos[photoIndex]?.url, 900)}
              alt={`${homestay.title} photo ${photoIndex + 1}`}
              className="h-full w-full select-none object-cover"
              draggable={false}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/10" />

            <div className="absolute right-4 top-4">{renderFavorite(true)}</div>

            {allPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={showPrevPhoto}
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-bright/90 text-on-surface shadow-md"
                >
                  <span className="material-symbols-outlined text-[22px]">chevron_left</span>
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={showNextPhoto}
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-bright/90 text-on-surface shadow-md"
                >
                  <span className="material-symbols-outlined text-[22px]">chevron_right</span>
                </button>
                <div className="absolute bottom-9 left-0 right-0 flex justify-center gap-1.5">
                  {allPhotos.map((p, i) => (
                    <span
                      key={p.url || i}
                      className={`h-1.5 rounded-full transition-all ${i === photoIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/55'}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={openPhotoViewer}
                  className="absolute bottom-8 right-3 rounded-full bg-black/40 px-3 py-1 font-body-md text-[12px] font-medium text-white backdrop-blur-md"
                >
                  {photoIndex + 1} / {allPhotos.length}
                </button>
              </>
            )}
          </div>

          <section className="relative -mt-5 rounded-t-[28px] bg-background px-margin-mobile pb-10 pt-7">
            {/* Title */}
            <p className="eyebrow mb-3 flex items-center gap-2">
              Floating homestay
              {homestay.isPro && <ProBadge />}
            </p>
            <h1 className="break-words font-display-lg-mobile text-[32px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface">
              {homestay.title}
            </h1>

            {homestay.address && (
              <p className="mt-2 flex items-center gap-1.5 font-body-md text-[14px] text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-tertiary">location_on</span>
                {homestay.address}
              </p>
            )}

            <div className="no-scrollbar -mx-margin-mobile mt-5 flex gap-2 overflow-x-auto px-margin-mobile">
              {facts.map((f) => (
                <span key={f.label} className="chip flex-shrink-0">
                  <span className="material-symbols-outlined text-[16px] text-primary">{f.icon}</span>
                  {f.label}
                </span>
              ))}
            </div>

            {hostName(homestay) && (
              <div className="mt-6 flex items-center gap-3 border-y border-outline-variant py-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-[17px] text-on-primary font-bold">
                  {hostName(homestay).charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="font-body-md text-[12px] text-on-surface-variant">Your host</p>
                  <p className="font-body-md text-[15px] font-semibold text-on-surface">{hostName(homestay)}</p>
                </div>
              </div>
            )}

            {/* Pricing */}
            <section className="mt-8">
              <SectionTitle eyebrow="Rates">Pricing</SectionTitle>
              {stayOptions.some((o) => o.price.discounted) && (
                <p className="mb-3 flex items-center gap-2">
                  <OfferBadge />
                  <span className="font-body-md text-[13px] text-on-surface-variant">Discounted rates for {selectedDateLabel}</span>
                </p>
              )}
              <div className="card grid grid-cols-2 divide-x divide-outline-variant/70 overflow-hidden">
                {stayOptions.map((opt) => (
                  <div key={opt.key} className="p-5">
                    <p className="flex items-center gap-1.5 font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
                      <span className={`material-symbols-outlined text-[16px] ${opt.key === 'day' ? 'text-tertiary' : 'text-primary'}`}>{opt.icon}</span>
                      {opt.label}
                    </p>
                    <p className="mt-2 text-[30px] font-display font-bold leading-none text-on-surface">₹{inr(opt.price.price)}</p>
                    <p className="mt-1 font-body-md text-[12px] text-on-surface-variant">per person</p>
                    {opt.price.discounted && (
                      <DiscountMeta originalPrice={opt.price.originalPrice} percentOff={opt.price.percentOff} className="mt-2" />
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-3">{renderExtras()}</div>
            </section>

            {/* Check-in and check-out times */}
            {homestay.stayTimes && (
              <section className="mt-10">
                <SectionTitle eyebrow="Timings">Check-in &amp; check-out</SectionTitle>
                {renderStayTimes()}
              </section>
            )}

            {/* About */}
            <section className="mt-10">
              <SectionTitle eyebrow="The stay">About this homestay</SectionTitle>
              <p
                className={`whitespace-pre-line font-body-md text-[15px] leading-relaxed text-on-surface-variant ${
                  !showFullDescription ? 'line-clamp-6' : ''
                }`}
              >
                {homestay.description}
              </p>
              {homestay.description?.length > 250 && (
                <button
                  type="button"
                  onClick={() => setShowFullDescription((value) => !value)}
                  className="mt-3 inline-flex items-center gap-1 font-body-md text-[14px] font-semibold text-on-surface underline decoration-outline-variant underline-offset-4"
                >
                  {showFullDescription ? 'Show less' : 'Read more'}
                  <span className="material-symbols-outlined text-[18px]">{showFullDescription ? 'expand_less' : 'expand_more'}</span>
                </button>
              )}
            </section>

            {/* Amenities */}
            {homestay.amenities?.length > 0 && (
              <section className="mt-10">
                <SectionTitle eyebrow="Comforts">Amenities</SectionTitle>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
                  {homestay.amenities.map((amenity) => (
                    <li key={amenity} className="flex min-w-0 items-center gap-3 font-body-md text-[14px] text-on-surface">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                        <span className="material-symbols-outlined text-[18px]">{getAmenityIcon(amenity)}</span>
                      </span>
                      <span className="truncate">{amenity}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Location */}
            {homestay.location && (
              <section className="mt-10">
                <SectionTitle eyebrow="Where">Location</SectionTitle>
                <AreaMap location={homestay.location} title={homestay.title} />
              </section>
            )}

            {/* Dates */}
            <section className="mt-10">
              <SectionTitle eyebrow="Step 01">Select your date</SectionTitle>
              {renderDateStrip(false)}
            </section>

            {/* Stay type */}
            <section className="mt-8">
              <SectionTitle eyebrow="Step 02">Choose your stay</SectionTitle>
              {renderStayTypes()}
            </section>

            <div className="mt-6 flex items-start gap-3 rounded-md border border-secondary/25 bg-secondary-container/60 p-4">
              <span className="material-symbols-outlined text-[22px] text-secondary">verified_user</span>
              <div>
                <p className="mb-0.5 font-body-md text-[14px] font-semibold text-on-secondary-container">You won't be charged yet.</p>
                <p className="font-body-md text-[13px] leading-relaxed text-on-surface-variant">Just select your preference to check availability.</p>
              </div>
            </div>
          </section>
        </div>

        {/* ======================================================
            DESKTOP
            ====================================================== */}
        <section className="mx-auto hidden max-w-container-max px-gutter pt-10 md:block">
          {/* Title block */}
          <div className="mb-8 flex items-end justify-between gap-6">
            <div className="min-w-0">
              <p className="eyebrow mb-4 flex items-center gap-2">
                Floating homestay · Loktak Lake
                {homestay.isPro && <ProBadge />}
              </p>
              <h1 className="break-words font-display-lg text-[44px] font-bold leading-[1.05] tracking-[-0.025em] text-on-surface lg:text-[56px]">
                {homestay.title}
              </h1>
              {homestay.address && (
                <p className="mt-3 flex items-center gap-1.5 font-body-md text-[15px] text-on-surface-variant">
                  <span className="material-symbols-outlined text-[18px] text-tertiary">location_on</span>
                  {homestay.address}
                </p>
              )}
            </div>
            <div className="flex flex-shrink-0 items-center gap-2">
              {gallery.length > 0 && (
                <button type="button" onClick={openPhotoViewer} className="btn-ghost px-4 py-2.5 text-[14px]">
                  <span className="material-symbols-outlined text-[18px]">grid_view</span>
                  All photos
                </button>
              )}
              {renderFavorite(false)}
            </div>
          </div>

          {/* Gallery mosaic */}
          <div className="mb-14 grid h-[500px] grid-cols-4 grid-rows-2 gap-3 overflow-hidden rounded-lg">
            <button
              type="button"
              onClick={openPhotoViewer}
              className={`group relative overflow-hidden bg-surface-container ${gallery.length ? 'col-span-2 row-span-2' : 'col-span-4 row-span-2'}`}
            >
              <img src={cldUrl(homestay.coverImage?.url, 1200)} alt={homestay.title} fetchpriority="high" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
            </button>
            {gallery.slice(0, 4).map((img, i) => (
              <button
                key={img.url || i}
                type="button"
                onClick={() => {
                  setPhotoIndex(i + 1);
                  setShowAllPhotos(true);
                }}
                className={`group relative overflow-hidden bg-surface-container ${
                  gallery.length === 1 ? 'col-span-2 row-span-2' : gallery.length === 2 ? 'col-span-2' : gallery.length === 3 && i === 2 ? 'col-span-2' : ''
                }`}
              >
                <img src={cldUrl(img.url, 600)} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                {i === 3 && gallery.length > 4 && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[24px] text-white font-display font-bold">
                    +{gallery.length - 4} more
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="grid grid-cols-1 gap-14 pb-section-padding lg:grid-cols-[1fr_400px]">
            {/* LEFT */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-b border-outline-variant pb-8">
                {hostName(homestay) && (
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-[18px] text-on-primary font-bold">
                      {hostName(homestay).charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-body-md text-[12px] text-on-surface-variant">Hosted by</p>
                      <p className="font-body-md text-[15px] font-semibold text-on-surface">{hostName(homestay)}</p>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {facts.map((f) => (
                    <span key={f.label} className="chip">
                      <span className="material-symbols-outlined text-[16px] text-primary">{f.icon}</span>
                      {f.label}
                    </span>
                  ))}
                </div>
              </div>

              <section className="border-b border-outline-variant py-10">
                <SectionTitle eyebrow="The stay">About this homestay</SectionTitle>
                <p className={`max-w-2xl whitespace-pre-line font-body-md text-[16px] leading-[1.75] text-on-surface-variant ${homestay.description?.length > 280 ? 'first-letter:float-left first-letter:mr-2 first-letter:first-letter:text-[56px] first-letter:leading-[0.9] first-letter:text-primary' : ''}`}>
                  {homestay.description}
                </p>
              </section>

              {homestay.amenities?.length > 0 && (
                <section className="border-b border-outline-variant py-10">
                  <SectionTitle eyebrow="Comforts">Amenities</SectionTitle>
                  <ul className="grid grid-cols-2 gap-x-8 gap-y-4 xl:grid-cols-3">
                    {homestay.amenities.map((amenity) => (
                      <li key={amenity} className="flex items-center gap-3 font-body-md text-[15px] text-on-surface">
                        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                          <span className="material-symbols-outlined text-[20px]">{getAmenityIcon(amenity)}</span>
                        </span>
                        {amenity}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {homestay.location && (
                <section className="border-b border-outline-variant py-10">
                  <SectionTitle eyebrow="Where">Location</SectionTitle>
                  <AreaMap location={homestay.location} title={homestay.title} className="max-w-2xl" />
                </section>
              )}

              <section className="py-10">
                <SectionTitle eyebrow="Rates">Pricing</SectionTitle>
                {stayOptions.some((o) => o.price.discounted) && (
                  <p className="mb-3 flex items-center gap-2">
                    <OfferBadge />
                    <span className="font-body-md text-[13px] text-on-surface-variant">Discounted rates for {selectedDateLabel}</span>
                  </p>
                )}
                <div className="grid max-w-2xl grid-cols-2 gap-4">
                  {stayOptions.map((opt) => (
                    <div key={opt.key} className="card p-6">
                      <p className="flex items-center gap-1.5 font-label-sm text-[11px] uppercase tracking-[0.14em] text-on-surface-variant">
                        <span className={`material-symbols-outlined text-[18px] ${opt.key === 'day' ? 'text-tertiary' : 'text-primary'}`}>{opt.icon}</span>
                        {opt.label}
                      </p>
                      <p className="mt-3 text-[36px] font-display font-bold leading-none text-on-surface">₹{inr(opt.price.price)}</p>
                      <p className="mt-1 font-body-md text-[13px] text-on-surface-variant">per person</p>
                      {opt.price.discounted && (
                        <DiscountMeta originalPrice={opt.price.originalPrice} percentOff={opt.price.percentOff} className="mt-2" />
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-4 max-w-2xl">{renderExtras()}</div>
              </section>

              {homestay.stayTimes && (
                <section className="border-t border-outline-variant py-10">
                  <SectionTitle eyebrow="Timings">Check-in &amp; check-out</SectionTitle>
                  {renderStayTimes()}
                </section>
              )}
            </div>

            {/* RIGHT BOOKING CARD */}
            <aside className="h-fit lg:sticky lg:top-24">
              <div className="card p-6">
                <div className="mb-5 flex items-baseline justify-between border-b border-outline-variant/70 pb-5">
                  <p className="font-body-md text-[14px] text-on-surface-variant">
                    <span className="text-[28px] font-display font-bold text-on-surface">
                      ₹{inr(selectedPrice.price)}
                    </span>{' '}
                    / person
                    {selectedPrice.discounted && (
                      <DiscountMeta originalPrice={selectedPrice.originalPrice} percentOff={selectedPrice.percentOff} className="mt-1" />
                    )}
                  </p>
                  <span className="font-body-md text-[13px] text-on-surface-variant">{selectedType === 'night' ? 'Night stay' : 'Day stay'}</span>
                </div>

                <p className="mb-3 font-body-md text-[13px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">Date</p>
                <div className="mb-6">{renderDateStrip(true)}</div>

                <p className="mb-3 font-body-md text-[13px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">Stay type</p>
                <div className="mb-6">{renderStayTypes()}</div>

                {renderBookButton()}

                <p className="mt-3 flex items-center justify-center gap-1.5 font-body-md text-[13px] text-on-surface-variant">
                  <span className="material-symbols-outlined text-[16px] text-secondary">verified_user</span>
                  You won't be charged yet.
                </p>
              </div>
            </aside>
          </div>
        </section>

        <MoreHomestays currentId={id} />
      </main>

      <Footer />

      {/* ========================================================
          MOBILE FIXED BOOKING BAR
          ======================================================== */}
      <div className="fixed inset-x-0 bottom-0 z-50 px-3 md:hidden" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center gap-2 rounded-[22px] border border-outline-variant/70 bg-surface-bright/95 p-2 pl-3 shadow-pill backdrop-blur-xl">
          <button type="button" aria-haspopup="dialog" onClick={() => setShowStaySheet(true)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
            <span className="hidden h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-tertiary-container text-tertiary min-[375px]:flex">
              <span className="material-symbols-outlined text-[20px]">calendar_month</span>
            </span>
            <span className="min-w-0">
              <span className="block truncate font-body-md text-[14px] font-semibold text-on-surface">{selectedDateLabel || 'Select date'}</span>
              <span className="block font-body-md text-[12px] text-on-surface-variant">Date</span>
            </span>
          </button>

          <div className="h-8 w-px flex-shrink-0 bg-outline-variant" />

          <button type="button" aria-haspopup="dialog" onClick={() => setShowStaySheet(true)} className="min-w-0 flex-shrink-0 px-1 text-left">
            <span className="block truncate font-body-md text-[13px] font-semibold text-on-surface">
              {selectedType === 'night' ? 'Night Stay' : 'Day Stay'}
            </span>
            <span className="block font-body-md text-[12px] text-on-surface-variant">Stay type</span>
          </button>

          <button
            type="button"
            disabled={!canBook}
            onClick={handleBookNow}
            className={`flex min-h-[45px] flex-shrink-0 items-center justify-center gap-1 rounded-2xl font-body-md font-semibold transition-colors disabled:cursor-not-allowed ${
              blockedLabel
                ? 'max-w-[88px] bg-surface-container-high px-2 py-1.5 text-center text-[13px] leading-tight text-on-surface-variant'
                : 'bg-btn px-4 py-3 text-[14px] text-on-tertiary hover:bg-brand disabled:opacity-50'
            }`}
          >
            {blockedLabel || 'Book'}
            {!blockedLabel && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
          </button>
        </div>
      </div>

      {/* ========================================================
          BOTTOM NAV
          ======================================================== */}
      <div className="hidden md:block">
        <BottomNav />
      </div>

      {/* ========================================================
          MOBILE STAY SHEET: date and stay type, from the booking bar.
          Sits under the calendar popup, which opens on top of it.
          ======================================================== */}
      {showStaySheet && (
        <div className="fixed inset-0 z-[55] flex items-end bg-[#111827]/60 md:hidden" onClick={() => setShowStaySheet(false)}>
          <div
            ref={staySheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="stay-sheet-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full overflow-y-auto overflow-x-hidden rounded-t-[28px] bg-background px-margin-mobile pt-5 focus-visible:ring-0 focus-visible:ring-offset-0"
            style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="stay-sheet-title" className="font-headline-md text-[22px] font-bold text-on-surface">Choose your stay</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowStaySheet(false)}
                className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-on-surface active:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="mb-3 flex items-center justify-between">
              <p className="font-body-md text-[15px] font-semibold text-on-surface">{selectedDateLabel || 'Select a date'}</p>
              <button
                type="button"
                onClick={() => setShowCalendar(true)}
                className="-my-2 flex items-center gap-1.5 py-2 font-body-md text-[14px] font-semibold text-primary"
              >
                <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                Calendar
              </button>
            </div>
            {renderDateStrip(false)}

            <p className="mb-3 mt-5 font-body-md text-[15px] font-semibold text-on-surface">Stay type</p>
            {renderStayTypes()}

            {renderBookButton('mt-6')}
          </div>
        </div>
      )}

      {/* ========================================================
          CALENDAR POPUP
          ======================================================== */}
      {showCalendar && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#111827]/60 px-4" onClick={() => setShowCalendar(false)}>
          <div className="w-full max-w-[360px]" onClick={(e) => e.stopPropagation()}>
            <MiniCalendar
              selectedDate={selectedDate ? new Date(`${selectedDate}T00:00:00`) : null}
              onSelect={handlePickDate}
              className="shadow-soft"
            />
          </div>
        </div>
      )}

      {/* ========================================================
          PHOTO VIEWER
          ======================================================== */}
      {showAllPhotos && allPhotos.length > 0 && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#111827]/95 backdrop-blur-sm" onClick={() => setShowAllPhotos(false)}>
          <button
            type="button"
            aria-label="Close photo viewer"
            onClick={() => setShowAllPhotos(false)}
            className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 md:right-6 md:top-6"
          >
            <span className="material-symbols-outlined">close</span>
          </button>

          <span className="absolute left-4 top-5 z-10 text-[18px] text-white/85 md:left-6 md:top-7 font-bold">
            <span className="text-white">{photoIndex + 1}</span>
            <span className="text-white/50"> / {allPhotos.length}</span>
          </span>

          <div
            className="relative flex h-full w-full items-center justify-center px-4 py-16 md:px-24"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <img
              src={cldUrl(allPhotos[photoIndex]?.url, 1600)}
              alt={`${homestay.title} photo ${photoIndex + 1}`}
              className="h-auto max-h-full w-auto max-w-full select-none rounded-md object-contain"
              draggable={false}
            />
          </div>

          {allPhotos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrevPhoto();
                }}
                className="absolute left-4 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 md:flex lg:left-8"
              >
                <span className="material-symbols-outlined">chevron_left</span>
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  showNextPhoto();
                }}
                className="absolute right-4 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 md:flex lg:right-8"
              >
                <span className="material-symbols-outlined">chevron_right</span>
              </button>

              <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 md:hidden">
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrevPhoto();
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20"
                >
                  <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    showNextPhoto();
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20"
                >
                  <span className="material-symbols-outlined">chevron_right</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}