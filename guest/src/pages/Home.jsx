import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import MiniCalendar from '../components/common/MiniCalendar';
import { listHomestays } from '../api/homestayApi';
import { listFavoriteIds, addFavorite, removeFavorite } from '../api/favoriteApi';
import { useAuth } from '../context/AuthContext';

function formatShortDate(date) {
  if (!date) return null;

  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function toISODate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [homestays, setHomestays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  const [selectedDate, setSelectedDate] = useState(null);
  const [stayTypes, setStayTypes] = useState({
    day: false,
    night: false,
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const datePickerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);

    listHomestays({ limit: 3 })
      .then((res) => {
        if (!cancelled) {
          setHomestays(res.data.homestays);
        }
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
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    listFavoriteIds()
      .then((res) => setFavoriteIds(new Set(res.data)))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleToggleFavorite = async (homestayId) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const isFav = favoriteIds.has(homestayId);

    setFavoriteIds((prev) => {
      const next = new Set(prev);

      isFav ? next.delete(homestayId) : next.add(homestayId);

      return next;
    });

    try {
      if (isFav) {
        await removeFavorite(homestayId);
      } else {
        await addFavorite(homestayId);
      }
    } catch {
      setFavoriteIds((prev) => {
        const next = new Set(prev);

        isFav ? next.add(homestayId) : next.delete(homestayId);

        return next;
      });
    }
  };

  useEffect(() => {
    if (!showDatePicker) return;

    const handleClickOutside = (e) => {
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(e.target)
      ) {
        setShowDatePicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () =>
      document.removeEventListener('mousedown', handleClickOutside);
  }, [showDatePicker]);

  const handleSearch = () => {
    const types = Object.entries(stayTypes)
      .filter(([, value]) => value)
      .map(([key]) => key);

    if (!selectedDate && types.length === 0) {
      navigate('/search');
      return;
    }

    const params = new URLSearchParams();

    if (selectedDate) {
      params.set('date', toISODate(selectedDate));
    }

    if (types.length) {
      params.set('types', types.join(','));
    }

    navigate(`/search/results?${params.toString()}`);
  };

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />

      <main className="flex-grow pt-[72px] pb-24 md:pb-0">

        {/* =========================================================
            HERO
            ========================================================= */}
        <section
          className="
            w-full

            /* Mobile */
            min-h-[470px]
            px-margin-mobile
            py-8

            /* Desktop - ORIGINAL */
            md:min-h-[614px]
            md:px-gutter
            md:py-section-padding

            flex flex-col
            items-center
            justify-center
            text-center
            relative
            bg-primary-container
          "
          style={{
            backgroundImage:
              'linear-gradient(rgba(0, 77, 64, 0.55), rgba(0, 77, 64, 0.55)), url(/loktak-lake-hero.jpg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Badge */}
          <span
            className="
              inline-flex
              items-center
              gap-2
              bg-surface/20
              backdrop-blur-sm
              border border-surface/30
              rounded-full
              px-4
              py-1.5
              mb-4
              md:mb-6
              text-on-primary
              font-label-sm
              text-label-sm
            "
          >
            <span className="material-symbols-outlined text-[16px]">
              nightlight
            </span>

            Experience floating life
          </span>

          {/* Heading */}
          <h1
            className="
              font-display-lg-mobile
              text-display-lg-mobile
              md:font-display-lg
              md:text-display-lg

              max-w-4xl
              mx-auto

              mb-4
              md:mb-6

              text-on-primary
            "
          >
            Experience Floating Homestays on{' '}
            <span className="text-primary-fixed">
              Loktak Lake
            </span>
          </h1>

          {/* Description */}
          <p
            className="
              font-body-lg
              text-[14px]
              md:text-body-lg

              leading-relaxed

              text-on-primary/90
              max-w-2xl
              mx-auto

              mb-7
              md:mb-12
            "
          >
            Book authentic floating homestays by selecting your stay date
            and preferred stay type. Immerse yourself in the world's only
            floating lake.
          </p>

          {/* =====================================================
              SEARCH BAR
              ===================================================== */}
          <div
            className="
              w-full
              max-w-4xl

              bg-surface
              rounded-2xl
              md:rounded-full

              shadow-pill

              p-2
              md:p-3

              flex
              flex-row
              items-center
              gap-1
              md:gap-4

              relative
              z-10

              md:transform
              md:translate-y-1/2
              md:mt-auto
            "
          >
            {/* DATE */}
            <div
              ref={datePickerRef}
              className="flex-1 min-w-0 relative"
            >
              <button
                type="button"
                onClick={() => setShowDatePicker((v) => !v)}
                className="
                  w-full
                  flex
                  items-center
                  px-3
                  md:px-4
                  py-2
                  md:border-r
                  border-outline-variant/30
                  hover:bg-surface-container-low
                  rounded-xl
                  md:rounded-none
                  transition-colors
                  text-left
                "
              >
                <div className="flex flex-col min-w-0">
                  <span
                    className="
                      font-label-sm
                      text-[10px]
                      md:text-label-sm
                      text-on-surface-variant
                      uppercase
                      tracking-wider
                      truncate
                    "
                  >
                    Select Date
                  </span>

                  <div className="flex items-center gap-1.5 md:gap-2 mt-1">
                    <span className="material-symbols-outlined text-outline text-[18px] md:text-[24px]">
                      calendar_today
                    </span>

                    <span className="font-body-md text-[13px] md:text-body-md text-on-surface truncate">
                      {selectedDate
                        ? formatShortDate(selectedDate)
                        : 'Add dates'}
                    </span>
                  </div>
                </div>
              </button>

              {showDatePicker && (
                <div className="absolute top-full left-0 mt-2 w-[min(320px,calc(100vw-2.5rem))] bg-surface rounded-xl shadow-lg border border-outline-variant/20 z-20 p-2">
                  <MiniCalendar
                    selectedDate={selectedDate}
                    onSelect={(date) => {
                      setSelectedDate(date);
                      setShowDatePicker(false);
                    }}
                  />
                </div>
              )}
            </div>

            {/* STAY TYPE */}
            <div
              className="
                flex-1
                min-w-0
                flex
                items-center
                px-3
                md:px-4
                py-2

                hover:bg-surface-container-low

                rounded-xl
                md:rounded-none

                transition-colors
                cursor-pointer
                relative
                group
              "
            >
              <div className="flex flex-col w-full min-w-0">
                <span
                  className="
                    font-label-sm
                    text-[10px]
                    md:text-label-sm
                    text-on-surface-variant
                    uppercase
                    tracking-wider
                    truncate
                  "
                >
                  Type of Stay
                </span>

                <div className="flex items-center justify-between mt-1 gap-1">
                  <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                    <span className="material-symbols-outlined text-outline text-[18px] md:text-[24px]">
                      water
                    </span>

                    <span className="font-body-md text-[13px] md:text-body-md text-on-surface truncate">
                      {stayTypes.day && stayTypes.night
                        ? 'Day & Night Stay'
                        : stayTypes.day
                          ? 'Day Stay'
                          : stayTypes.night
                            ? 'Night Stay'
                            : 'Select stay type'}
                    </span>
                  </div>

                  <span className="hidden md:inline material-symbols-outlined text-outline">
                    expand_more
                  </span>
                </div>
              </div>

              {/* Stay dropdown */}
              <div
                className="
                  absolute
                  top-full
                  left-0
                  mt-2

                  w-[min(280px,calc(100vw-2.5rem))]
                  md:w-full

                  bg-surface
                  rounded-xl
                  shadow-lg
                  border
                  border-outline-variant/20

                  hidden
                  group-hover:block

                  opacity-0
                  group-hover:opacity-100

                  transition-opacity
                  z-20
                "
              >
                <div className="p-2 flex flex-col gap-1">
                  <label className="flex items-center gap-3 p-3 hover:bg-surface-container rounded-lg cursor-pointer">
                    <input
                      className="rounded text-primary focus:ring-primary h-5 w-5 border-outline-variant"
                      type="checkbox"
                      checked={stayTypes.day}
                      onChange={() =>
                        setStayTypes((prev) => ({
                          ...prev,
                          day: !prev.day,
                        }))
                      }
                    />

                    <span className="font-body-md text-body-md">
                      Day Stay
                    </span>
                  </label>

                  <label className="flex items-center gap-3 p-3 hover:bg-surface-container rounded-lg cursor-pointer">
                    <input
                      className="rounded text-primary focus:ring-primary h-5 w-5 border-outline-variant"
                      type="checkbox"
                      checked={stayTypes.night}
                      onChange={() =>
                        setStayTypes((prev) => ({
                          ...prev,
                          night: !prev.night,
                        }))
                      }
                    />

                    <span className="font-body-md text-body-md">
                      Night Stay
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* SEARCH */}
            <button
              onClick={handleSearch}
              aria-label="Search"
              className="
                flex-shrink-0
                bg-primary
                text-on-primary
                rounded-full

                h-11
                w-11

                md:h-auto
                md:w-auto
                md:px-8
                md:py-4

                font-body-md
                text-body-md
                font-semibold

                flex
                items-center
                justify-center
                gap-2

                hover:bg-primary/90
                transition-colors
                shadow-md
              "
            >
              <span className="material-symbols-outlined filled text-[20px] md:text-[24px]">
                search
              </span>

              <span className="hidden md:inline">
                Search
              </span>
            </button>
          </div>
        </section>

        {/* =========================================================
            SPACING
            ========================================================= */}
        <div className="h-5 md:h-16" />

        {/* =========================================================
            AVAILABLE HOMESTAYS
            ========================================================= */}
        <section
          className="
            max-w-container-max
            mx-auto
            px-margin-mobile
            md:px-gutter

            py-8
            md:py-section-padding
          "
        >
          {/* Section Header */}
          <div className="flex justify-between items-end mb-5 md:mb-8">
            <div>
              <h2 className="font-headline-md text-[22px] md:text-headline-md text-on-surface mb-1 md:mb-2">
                Available Homestays
              </h2>

              <p className="font-body-md text-[14px] md:text-body-md text-on-surface-variant">
                Handpicked stays right on the lake.
              </p>
            </div>

            {/* Desktop only */}
            <Link
              to="/explore"
              className="
                hidden
                md:flex
                items-center
                gap-1
                font-body-md
                text-body-md
                text-primary
                hover:text-primary/80
                transition-colors
                font-medium
              "
            >
              View all

              <span className="material-symbols-outlined text-[20px]">
                arrow_forward
              </span>
            </Link>
          </div>

          {/* Loading */}
          {loading && (
            <>
              {/* Mobile */}
              <div className="flex md:hidden gap-4 overflow-x-auto pb-2 -mx-margin-mobile px-margin-mobile">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="
                      min-w-[82vw]
                      rounded-2xl
                      overflow-hidden
                      border
                      border-outline-variant/10
                      animate-pulse
                    "
                  >
                    <div className="aspect-[16/10] bg-surface-container" />

                    <div className="p-4 space-y-3">
                      <div className="h-5 bg-surface-container rounded w-3/4" />
                      <div className="h-4 bg-surface-container rounded w-full" />
                      <div className="h-4 bg-surface-container rounded w-full" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="rounded-lg overflow-hidden border border-outline-variant/10 animate-pulse"
                  >
                    <div className="aspect-[16/9] bg-surface-container" />

                    <div className="p-6 space-y-4">
                      <div className="h-5 bg-surface-container rounded w-3/4" />
                      <div className="h-4 bg-surface-container rounded w-full" />
                      <div className="h-4 bg-surface-container rounded w-full" />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Error */}
          {!loading && error && (
            <p className="font-body-md text-body-md text-error text-center py-12">
              {error}
            </p>
          )}

          {/* Empty */}
          {!loading && !error && homestays.length === 0 && (
            <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
              No homestays available right now.
            </p>
          )}

          {/* =====================================================
              HOMESTAYS
              ===================================================== */}
          {!loading && !error && homestays.length > 0 && (
            <>
              {/* MOBILE CAROUSEL */}
              <div
                className="
                  flex
                  md:hidden

                  gap-4

                  overflow-x-auto
                  overflow-y-visible

                  snap-x
                  snap-mandatory

                  pb-3

                  -mx-margin-mobile
                  px-margin-mobile

                  [scrollbar-width:none]
                  [&::-webkit-scrollbar]:hidden
                "
              >
                {homestays.map((homestay) => (
                  <div
                    key={homestay._id}
                    className="
                      min-w-[82vw]
                      snap-start
                    "
                  >
                    <HomestayCard
                      homestay={homestay}
                      isFavorite={favoriteIds.has(homestay._id)}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  </div>
                ))}
              </div>

              {/* DESKTOP GRID - ORIGINAL BEHAVIOUR */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {homestays.map((homestay) => (
                  <HomestayCard
                    key={homestay._id}
                    homestay={homestay}
                    isFavorite={favoriteIds.has(homestay._id)}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            </>
          )}

          {/* Mobile View All */}
          <div className="mt-6 md:mt-8 text-center md:hidden">
            <Link
              to="/explore"
              className="
                inline-flex
                items-center
                justify-center
                bg-surface-container
                rounded-full
                px-6
                py-3
                font-body-md
                text-[14px]
                text-on-surface
                font-medium
                hover:bg-surface-container-high
                transition-colors
              "
            >
              View all homestays
            </Link>
          </div>
        </section>

        {/* =========================================================
            WHY PHUMDHIX
            ========================================================= */}
        <section
          className="
            max-w-container-max
            mx-auto
            px-margin-mobile
            md:px-gutter

            pb-8
            md:pb-section-padding
          "
        >
          <p className="font-label-sm text-label-sm text-primary uppercase tracking-wider mb-4">
            Why PhumdhiX?
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
            <div className="bg-surface rounded-lg shadow-card p-5 md:p-6 flex gap-4 items-start">
              <span className="flex-shrink-0 flex items-center justify-center h-11 w-11 rounded-full bg-secondary-container text-primary">
                <span className="material-symbols-outlined">
                  verified
                </span>
              </span>

              <div>
                <h3 className="font-body-lg text-body-lg font-semibold text-on-surface mb-1">
                  Verified Homestays
                </h3>

                <p className="font-body-md text-body-md text-on-surface-variant">
                  Every homestay is reviewed by our team before it goes live.
                </p>
              </div>
            </div>

            <div className="bg-surface rounded-lg shadow-card p-5 md:p-6 flex gap-4 items-start">
              <span className="flex-shrink-0 flex items-center justify-center h-11 w-11 rounded-full bg-secondary-container text-primary">
                <span className="material-symbols-outlined">
                  bolt
                </span>
              </span>

              <div>
                <h3 className="font-body-lg text-body-lg font-semibold text-on-surface mb-1">
                  Secure Booking
                </h3>

                <p className="font-body-md text-body-md text-on-surface-variant">
                  Reserve your stay with a secure advance payment, no hidden fees.
                </p>
              </div>
            </div>

            <div className="bg-surface rounded-lg shadow-card p-5 md:p-6 flex gap-4 items-start">
              <span className="flex-shrink-0 flex items-center justify-center h-11 w-11 rounded-full bg-secondary-container text-primary">
                <span className="material-symbols-outlined">
                  favorite
                </span>
              </span>

              <div>
                <h3 className="font-body-lg text-body-lg font-semibold text-on-surface mb-1">
                  Loktak Local
                </h3>

                <p className="font-body-md text-body-md text-on-surface-variant">
                  Built specifically for floating homestays on Loktak Lake.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            PARTNER CTA
            ========================================================= */}
        <section
          className="
            max-w-container-max
            mx-auto
            px-margin-mobile
            md:px-gutter

            pb-8
            md:pb-section-padding
          "
        >
          <div
            className="
              relative
              overflow-hidden
              rounded-lg
              bg-primary

              px-6
              md:px-16

              py-10
              md:py-20

              text-center
            "
          >
            <h2 className="font-display-lg-mobile text-display-lg-mobile md:font-display-lg md:text-display-lg text-on-primary mb-4">
              Partner with PhumdhiX
            </h2>

            <p className="font-body-lg text-body-lg text-on-primary/90 max-w-xl mx-auto mb-8">
              List your floating homestay on PhumdhiX and welcome guests to Loktak Lake.
            </p>

            <Link
              to={isAuthenticated ? '/become-partner' : '/login'}
              className="
                inline-flex
                items-center
                gap-2
                bg-surface
                text-primary
                rounded-full
                px-8
                py-4
                font-body-md
                text-body-md
                font-semibold
                hover:bg-surface-container-low
                transition-colors
              "
            >
              Apply to Become a Partner

              <span className="material-symbols-outlined text-[18px]">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />

      <div className="h-16 md:hidden" />

      <BottomNav />
    </div>
  );
}