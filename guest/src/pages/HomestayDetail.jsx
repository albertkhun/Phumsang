import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
import { useAuth } from '../context/AuthContext';

const DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DATE_STRIP_LENGTH = 14;

function toISODate(date) {
  return date.toISOString().slice(0, 10);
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

export default function HomestayDetail() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [homestay, setHomestay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);

  const [availability, setAvailability] = useState({});
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedType, setSelectedType] = useState('day');

  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showFullDescription, setShowFullDescription] = useState(false);

  const touchStartXRef = useRef(null);

  // Refs for mobile bottom booking bar navigation
  const datesSectionRef = useRef(null);
  const stayTypeSectionRef = useRef(null);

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

    getHomestayById(id)
      .then((res) => {
        if (!cancelled) {
          setHomestay(res.data);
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
  }, [id]);

  /* ============================================================
     AVAILABILITY
     ============================================================ */
  useEffect(() => {
    const from = toISODate(dateStrip[0]);
    const to = toISODate(dateStrip[dateStrip.length - 1]);

    getAvailability(id, from, to)
      .then((res) => {
        const map = {};

        res.data.slots.forEach((s) => {
          map[s.date] = {
            day: s.day?.status || 'available',
            night: s.night?.status || 'available',
          };
        });

        setAvailability(map);

        const firstOpen = dateStrip.find((d) => {
          const iso = toISODate(d);

          const dayStatus = map[iso]?.day || 'available';
          const nightStatus = map[iso]?.night || 'available';

          return (
            dayStatus === 'available' ||
            nightStatus === 'available'
          );
        });

        setSelectedDate(
          toISODate(firstOpen || dateStrip[0])
        );
      })
      .catch(() => {});

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /* ============================================================
     FAVORITE
     ============================================================ */
  useEffect(() => {
    if (!isAuthenticated) return;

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
  const handleBookNow = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const params = new URLSearchParams({
      homestayId: id,
      date: selectedDate,
      type: selectedType,
    });

    navigate(`/booking/confirm?${params.toString()}`);
  };

  /* ============================================================
     MOBILE SCROLL HELPERS
     ============================================================ */
  const scrollToDates = () => {
    datesSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const scrollToStayType = () => {
    stayTypeSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  /* ============================================================
     LOADING
     ============================================================ */
  if (loading) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header />

        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Loading homestay…
          </p>
        </main>

        <Footer />

        <div className="h-16 md:hidden" />
        <BottomNav />
      </div>
    );
  }

  /* ============================================================
     ERROR
     ============================================================ */
  if (error || !homestay) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header />

        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-error">
            {error || 'Homestay not found.'}
          </p>
        </main>

        <Footer />

        <div className="h-16 md:hidden" />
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

  const isDayBooked =
    selectedStatus?.day === 'booked' ||
    selectedStatus?.day === 'closed';

  const isNightBooked =
    selectedStatus?.night === 'booked' ||
    selectedStatus?.night === 'closed';

  const canBook =
    selectedType === 'day'
      ? !isDayBooked
      : !isNightBooked;

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />

      <main className="flex-grow pt-[88px] pb-24 md:pb-0">

        {/* ======================================================
            MOBILE
            ====================================================== */}
        <div className="md:hidden">

          <section className="px-4 pt-4 pb-32">

            {/* ==================================================
                IMAGE GALLERY
                ================================================== */}
            <div className="relative mb-4">

              <div
                className="
                  relative
                  w-full
                  aspect-[4/3]
                  rounded-[28px]
                  overflow-hidden
                  bg-surface-container
                "
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <img
                  src={allPhotos[photoIndex]?.url}
                  alt={`${homestay.title} photo ${
                    photoIndex + 1
                  }`}
                  className="
                    w-full
                    h-full
                    object-cover
                    select-none
                  "
                  draggable={false}
                />

                {/* Previous photo */}
                {allPhotos.length > 1 && (
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={showPrevPhoto}
                    className="
                      absolute
                      left-3
                      top-1/2
                      -translate-y-1/2
                      h-11
                      w-11
                      rounded-full
                      bg-surface/95
                      flex
                      items-center
                      justify-center
                      shadow-md
                    "
                  >
                    <span className="material-symbols-outlined text-[24px]">
                      chevron_left
                    </span>
                  </button>
                )}

                {/* Next photo */}
                {allPhotos.length > 1 && (
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={showNextPhoto}
                    className="
                      absolute
                      right-3
                      top-1/2
                      -translate-y-1/2
                      h-11
                      w-11
                      rounded-full
                      bg-surface/95
                      flex
                      items-center
                      justify-center
                      shadow-md
                    "
                  >
                    <span className="material-symbols-outlined text-[24px]">
                      chevron_right
                    </span>
                  </button>
                )}

                {/* Photo counter */}
                {allPhotos.length > 1 && (
                  <span
                    className="
                      absolute
                      bottom-3
                      right-3
                      bg-inverse-surface/75
                      text-inverse-on-surface
                      rounded-full
                      px-3
                      py-1
                      text-sm
                    "
                  >
                    {photoIndex + 1} / {allPhotos.length}
                  </span>
                )}
              </div>
            </div>

            {/* ==================================================
                BADGES
                ================================================== */}
            <div className="flex gap-2 overflow-x-auto pb-1 mb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">

              {/* Verified */}
              <span
                className="
                  flex-shrink-0
                  inline-flex
                  items-center
                  gap-1.5
                  rounded-full
                  bg-secondary-container
                  text-primary
                  px-3
                  py-2
                  text-[12px]
                  font-semibold
                "
              >
                <span className="material-symbols-outlined text-[16px]">
                  verified
                </span>

                Verified
              </span>

              {/* Max guests */}
              {homestay.maxGuests && (
                <span
                  className="
                    flex-shrink-0
                    inline-flex
                    items-center
                    gap-1.5
                    rounded-full
                    bg-surface-container
                    text-on-surface
                    px-3
                    py-2
                    text-[12px]
                    font-semibold
                  "
                >
                  <span className="material-symbols-outlined text-[16px]">
                    group
                  </span>

                  Max {homestay.maxGuests} Guests
                </span>
              )}
            </div>

            {/* ==================================================
                TITLE + FAVORITE
                ================================================== */}
            <div className="flex items-start justify-between gap-4 mb-2">

              <h1
                className="
                  min-w-0
                  font-display-lg-mobile
                  text-display-lg-mobile
                  text-on-surface
                  leading-tight
                  break-words
                "
              >
                {homestay.title}
              </h1>

              <button
                type="button"
                aria-label={
                  isFavorite
                    ? 'Remove from favorites'
                    : 'Add to favorites'
                }
                onClick={handleToggleFavorite}
                className={`
                  flex-shrink-0
                  flex
                  items-center
                  justify-center
                  h-11
                  w-11
                  rounded-full
                  bg-surface-container-low
                  transition-colors
                  ${
                    isFavorite
                      ? 'text-error'
                      : 'text-on-surface hover:text-error'
                  }
                `}
              >
                <span
                  className={`material-symbols-outlined ${
                    isFavorite ? 'filled' : ''
                  }`}
                >
                  favorite
                </span>
              </button>
            </div>

            {/* ==================================================
                LOCATION
                ================================================== */}
            {homestay.address && (
              <p className="flex items-center gap-2 font-body-md text-[15px] text-on-surface-variant mb-5">
                <span className="material-symbols-outlined text-[20px] text-primary">
                  location_on
                </span>

                {homestay.address}
              </p>
            )}

            {/* ==================================================
                HOST
                ================================================== */}
            {homestay.owner?.fullName && (
              <div
                className="
                  flex
                  items-center
                  justify-between
                  py-4
                  border-y
                  border-outline-variant/20
                  mb-7
                "
              >
                <p className="text-[15px] font-semibold text-on-surface">
                  Hosted by {homestay.owner.fullName}
                </p>

                <span className="material-symbols-outlined text-on-surface">
                  chevron_right
                </span>
              </div>
            )}

            {/* ==================================================
                PRICING
                ================================================== */}
            <section className="mb-8">

              <div className="flex items-center gap-3 mb-4">
                <span
                  className="
                    flex
                    items-center
                    justify-center
                    h-9
                    w-9
                    rounded-full
                    bg-error-container
                    text-error
                  "
                >
                  <span className="material-symbols-outlined text-[20px]">
                    currency_rupee
                  </span>
                </span>

                <h2 className="text-[20px] font-semibold text-on-surface">
                  Pricing &amp; Additional Charges
                </h2>
              </div>

              <div
                className="
                  bg-surface
                  rounded-2xl
                  border
                  border-outline-variant/20
                  overflow-hidden
                "
              >
                {/* Main pricing */}
                <div className="grid grid-cols-2">

                  {/* Day */}
                  <div className="p-5 text-center border-r border-outline-variant/20">
                    <div className="flex items-center justify-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-[24px] text-primary">
                        light_mode
                      </span>

                      <span className="font-semibold text-on-surface">
                        Day Stay
                      </span>
                    </div>

                    <div className="text-[30px] font-bold text-primary">
                      ₹{homestay.dayPrice}
                    </div>

                    <span className="text-[13px] text-on-surface-variant">
                      /person
                    </span>
                  </div>

                  {/* Night */}
                  <div className="p-5 text-center">
                    <div className="flex items-center justify-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-[24px] text-primary">
                        dark_mode
                      </span>

                      <span className="font-semibold text-on-surface">
                        Night Stay
                      </span>
                    </div>

                    <div className="text-[30px] font-bold text-primary">
                      ₹{homestay.nightPrice}
                    </div>

                    <span className="text-[13px] text-on-surface-variant">
                      /person
                    </span>
                  </div>
                </div>

                {/* Optional charges */}
                {(homestay.kitchenCharge > 0 ||
                  homestay.boatPickupCharge > 0) && (
                  <div className="border-t border-outline-variant/20 p-5">

                    <p className="font-semibold text-on-surface mb-1">
                      Optional Charges
                    </p>

                    <p className="text-[13px] text-on-surface-variant mb-4">
                      Not included in the booking total.
                    </p>

                    {homestay.kitchenCharge > 0 && (
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-[15px] text-on-surface">
                          Kitchen Usage
                        </span>

                        <span className="font-semibold text-on-surface">
                          ₹{homestay.kitchenCharge}
                        </span>
                      </div>
                    )}

                    {homestay.boatPickupCharge > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-[15px] text-on-surface">
                          Boat Pickup &amp; Drop
                        </span>

                        <span className="font-semibold text-on-surface">
                          ₹{homestay.boatPickupCharge}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* ==================================================
                AMENITIES
                ================================================== */}
            {homestay.amenities?.length > 0 && (
              <section className="mb-8">

                <div className="flex items-center gap-3 mb-4">
                  <span
                    className="
                      flex
                      items-center
                      justify-center
                      h-9
                      w-9
                      rounded-full
                      bg-secondary-container
                      text-primary
                    "
                  >
                    <span className="material-symbols-outlined">
                      waves
                    </span>
                  </span>

                  <h2 className="text-[20px] font-semibold text-on-surface">
                    Amenities
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {homestay.amenities.map((amenity) => (
                    <div
                      key={amenity}
                      className="
                        flex
                        items-center
                        gap-3
                        bg-surface-container-low
                        rounded-full
                        px-4
                        py-3
                        min-w-0
                      "
                    >
                      <span className="material-symbols-outlined text-[20px] text-primary flex-shrink-0">
                        {getAmenityIcon(amenity)}
                      </span>

                      <span className="text-[13px] text-on-surface truncate">
                        {amenity}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ==================================================
                ABOUT
                ================================================== */}
            <section className="mb-8">

              <div className="flex items-center gap-3 mb-4">
                <span
                  className="
                    flex
                    items-center
                    justify-center
                    h-9
                    w-9
                    rounded-full
                    bg-secondary-container
                    text-primary
                  "
                >
                  <span className="material-symbols-outlined">
                    description
                  </span>
                </span>

                <h2 className="text-[20px] font-semibold text-on-surface">
                  About this homestay
                </h2>
              </div>

              <p
                className={`
                  font-body-md
                  text-[15px]
                  leading-relaxed
                  text-on-surface-variant
                  whitespace-pre-line
                  ${
                    !showFullDescription
                      ? 'line-clamp-6'
                      : ''
                  }
                `}
              >
                {homestay.description}
              </p>

              {homestay.description?.length > 250 && (
                <button
                  type="button"
                  onClick={() =>
                    setShowFullDescription(
                      (value) => !value
                    )
                  }
                  className="
                    mt-3
                    inline-flex
                    items-center
                    gap-2
                    text-primary
                    font-semibold
                    text-[15px]
                  "
                >
                  {showFullDescription
                    ? 'Show less'
                    : 'Read more'}

                  <span className="material-symbols-outlined text-[20px]">
                    {showFullDescription
                      ? 'expand_less'
                      : 'expand_more'}
                  </span>
                </button>
              )}
            </section>

            {/* ==================================================
                SELECT YOUR DATES
                ================================================== */}
            <section
              ref={datesSectionRef}
              className="mb-8 scroll-mt-24"
            >

              <div className="flex items-center gap-3 mb-2">
                <span
                  className="
                    flex
                    items-center
                    justify-center
                    h-9
                    w-9
                    rounded-full
                    bg-secondary-container
                    text-primary
                  "
                >
                  <span className="material-symbols-outlined">
                    calendar_month
                  </span>
                </span>

                <h2 className="text-[20px] font-semibold text-on-surface">
                  Select your dates
                </h2>
              </div>

              <p className="text-[14px] text-on-surface-variant mb-4">
                Choose your preferred date to check availability
              </p>

              <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {dateStrip.map((d) => {
                  const iso = toISODate(d);
                  const status = availability[iso];

                  const fullyBooked =
                    status &&
                    (status.day === 'booked' ||
                      status.day === 'closed') &&
                    (status.night === 'booked' ||
                      status.night === 'closed');

                  const isSelected =
                    selectedDate === iso;

                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={fullyBooked}
                      onClick={() =>
                        setSelectedDate(iso)
                      }
                      className={`
                        flex-shrink-0
                        flex
                        flex-col
                        items-center
                        justify-center
                        h-[108px]
                        w-[76px]
                        rounded-2xl
                        border
                        transition-colors
                        ${
                          isSelected
                            ? 'border-primary bg-secondary-container/50 text-primary'
                            : fullyBooked
                              ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                              : 'border-outline-variant/40 text-on-surface bg-surface hover:bg-surface-container-low'
                        }
                      `}
                    >
                      <span className="text-[11px] font-semibold">
                        {DAY_LABELS[d.getDay()]}
                      </span>

                      <span className="text-[24px] font-bold mt-1">
                        {d.getDate()}
                      </span>

                      <span className="text-[12px] mt-1">
                        {d.toLocaleDateString('en-US', {
                          month: 'short',
                        })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ==================================================
                STAY TYPE
                ================================================== */}
            <section
              ref={stayTypeSectionRef}
              className="mb-5 scroll-mt-24"
            >

              <div className="flex items-center gap-3 mb-2">
                <span
                  className="
                    flex
                    items-center
                    justify-center
                    h-9
                    w-9
                    rounded-full
                    bg-secondary-container
                    text-primary
                  "
                >
                  <span className="material-symbols-outlined">
                    waves
                  </span>
                </span>

                <h2 className="text-[20px] font-semibold text-on-surface">
                  Stay type
                </h2>
              </div>

              <p className="text-[14px] text-on-surface-variant mb-4">
                Choose how you want to experience the stay
              </p>

              <div className="grid grid-cols-2 gap-3">

                {/* Day */}
                <button
                  type="button"
                  disabled={isDayBooked}
                  onClick={() =>
                    setSelectedType('day')
                  }
                  className={`
                    h-[112px]
                    rounded-2xl
                    border
                    flex
                    flex-col
                    items-center
                    justify-center
                    gap-2
                    transition-colors
                    ${
                      selectedType === 'day'
                        ? 'border-primary bg-secondary-container/40 text-primary'
                        : isDayBooked
                          ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                          : 'border-outline-variant/40 text-on-surface'
                    }
                  `}
                >
                  <span className="material-symbols-outlined text-[32px]">
                    light_mode
                  </span>

                  <span className="font-semibold">
                    Day Stay
                  </span>
                </button>

                {/* Night */}
                <button
                  type="button"
                  disabled={isNightBooked}
                  onClick={() =>
                    setSelectedType('night')
                  }
                  className={`
                    h-[112px]
                    rounded-2xl
                    border
                    flex
                    flex-col
                    items-center
                    justify-center
                    gap-2
                    transition-colors
                    ${
                      selectedType === 'night'
                        ? 'border-primary bg-secondary-container/40 text-primary'
                        : isNightBooked
                          ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                          : 'border-outline-variant/40 text-on-surface'
                    }
                  `}
                >
                  <span className="material-symbols-outlined text-[32px]">
                    dark_mode
                  </span>

                  <span className="font-semibold">
                    Night Stay
                  </span>
                </button>
              </div>
            </section>

            {/* ==================================================
                NO CHARGE NOTICE
                ================================================== */}
            <div
              className="
                flex
                gap-3
                items-start
                rounded-2xl
                bg-secondary-container/50
                p-4
                mb-8
              "
            >
              <span className="material-symbols-outlined text-primary text-[24px]">
                verified_user
              </span>

              <div>
                <p className="font-semibold text-[14px] text-primary mb-1">
                  You won't be charged yet.
                </p>

                <p className="text-[13px] leading-relaxed text-on-surface-variant">
                  Just select your preference to check availability.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* ======================================================
            DESKTOP
            ====================================================== */}
        <section className="hidden md:block max-w-container-max mx-auto px-gutter pt-8">

          {/* Desktop Gallery */}
          <div className="grid grid-cols-[1.5fr_1fr_1fr] grid-rows-2 gap-4 mb-10 h-[480px]">

            <div className="rounded-lg overflow-hidden col-start-1 row-start-1 row-span-2">
              <img
                src={homestay.coverImage?.url}
                alt={homestay.title}
                className="w-full h-full object-cover"
              />
            </div>

            {gallery[0] && (
              <div className="rounded-lg overflow-hidden col-start-2 row-start-1">
                <img
                  src={gallery[0].url}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {gallery[1] && (
              <div className="rounded-lg overflow-hidden col-start-3 row-start-1">
                <img
                  src={gallery[1].url}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="relative rounded-lg overflow-hidden col-start-2 col-span-2 row-start-2">

              {gallery[2] && (
                <img
                  src={gallery[2].url}
                  alt=""
                  className="w-full h-full object-cover"
                />
              )}

              {gallery.length > 0 && (
                <button
                  type="button"
                  onClick={openPhotoViewer}
                  className="
                    absolute
                    bottom-4
                    right-4
                    inline-flex
                    items-center
                    gap-2
                    bg-surface
                    rounded-full
                    px-4
                    py-2
                    font-body-md
                    font-semibold
                    text-on-surface
                    shadow-md
                  "
                >
                  <span className="material-symbols-outlined text-[18px]">
                    grid_view
                  </span>

                  Show All Photos
                </button>
              )}
            </div>
          </div>

          {/* Desktop Content */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10 pb-section-padding">

            {/* LEFT */}
            <div>

              <div className="flex items-start justify-between gap-4 mb-2">

                <h1 className="min-w-0 font-display-lg text-display-lg text-on-surface break-words">
                  {homestay.title}
                </h1>

                <button
                  type="button"
                  aria-label={
                    isFavorite
                      ? 'Remove from favorites'
                      : 'Add to favorites'
                  }
                  onClick={handleToggleFavorite}
                  className={`
                    flex-shrink-0
                    flex
                    items-center
                    justify-center
                    h-11
                    w-11
                    rounded-full
                    bg-surface-container-low
                    ${
                      isFavorite
                        ? 'text-error'
                        : 'text-on-surface'
                    }
                  `}
                >
                  <span
                    className={`material-symbols-outlined ${
                      isFavorite ? 'filled' : ''
                    }`}
                  >
                    favorite
                  </span>
                </button>
              </div>

              {homestay.address && (
                <p className="flex items-center gap-1 font-body-md text-body-md text-on-surface-variant mb-3">
                  <span className="material-symbols-outlined text-[18px]">
                    location_on
                  </span>

                  {homestay.address}
                </p>
              )}

              <div className="flex items-center flex-wrap gap-3 mb-6">

                {homestay.owner?.fullName && (
                  <span className="flex items-center gap-1 font-body-md text-body-md text-on-surface-variant">
                    <span className="material-symbols-outlined text-[18px]">
                      person
                    </span>

                    Hosted by {homestay.owner.fullName}
                  </span>
                )}

                {homestay.maxGuests && (
                  <span className="inline-flex items-center gap-1 bg-secondary-container text-on-secondary-container rounded-full px-3 py-1 font-label-sm text-label-sm">
                    <span className="material-symbols-outlined text-[16px]">
                      group
                    </span>

                    Max {homestay.maxGuests} Guests
                  </span>
                )}
              </div>

              <hr className="border-outline-variant/30 mb-6" />

              <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
                About this homestay
              </h2>

              <p className="font-body-md text-body-md text-on-surface-variant whitespace-pre-line mb-10">
                {homestay.description}
              </p>

              <hr className="border-outline-variant/30 mb-6" />

              {homestay.amenities?.length > 0 && (
                <>
                  <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
                    Amenities
                  </h2>

                  <div className="flex flex-wrap gap-3">
                    {homestay.amenities.map((amenity) => (
                      <span
                        key={amenity}
                        className="inline-flex items-center gap-2 bg-surface-container-low rounded-md px-4 py-3 font-body-md text-body-md text-on-surface"
                      >
                        <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                          {getAmenityIcon(amenity)}
                        </span>

                        {amenity}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* RIGHT BOOKING SIDEBAR */}
            <aside className="lg:sticky lg:top-24 h-fit bg-surface rounded-lg shadow-card p-6">

              <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
                Pricing &amp; Additional Charges
              </h2>

              <div className="flex justify-between items-center mb-2">
                <span className="font-body-md text-body-md text-on-surface">
                  Day Stay
                </span>

                <span className="font-body-md text-body-md text-on-surface">
                  <span className="font-semibold">
                    ₹{homestay.dayPrice}
                  </span>
                  /person
                </span>
              </div>

              <div className="flex justify-between items-center mb-4">
                <span className="font-body-md text-body-md text-on-surface">
                  Night Stay
                </span>

                <span className="font-body-md text-body-md text-on-surface">
                  <span className="font-semibold">
                    ₹{homestay.nightPrice}
                  </span>
                  /person
                </span>
              </div>

              {(homestay.kitchenCharge > 0 ||
                homestay.boatPickupCharge > 0) && (
                <>
                  <p className="font-body-md text-body-md font-semibold text-on-surface mt-4 mb-1">
                    Optional Charges
                  </p>

                  <p className="font-label-sm text-label-sm text-on-surface-variant mb-2">
                    Not included in the booking total.
                  </p>

                  {homestay.kitchenCharge > 0 && (
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-body-md text-body-md text-on-surface">
                        Kitchen Usage
                      </span>

                      <span className="font-body-md text-body-md font-semibold text-on-surface">
                        ₹{homestay.kitchenCharge}
                      </span>
                    </div>
                  )}

                  {homestay.boatPickupCharge > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="font-body-md text-body-md text-on-surface">
                        Boat Pickup &amp; Drop
                      </span>

                      <span className="font-body-md text-body-md font-semibold text-on-surface">
                        ₹{homestay.boatPickupCharge}
                      </span>
                    </div>
                  )}
                </>
              )}

              <hr className="border-outline-variant/30 my-4" />

              <p className="font-body-md text-body-md font-semibold text-on-surface mb-3">
                Select your dates
              </p>

              <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
                {dateStrip.map((d) => {
                  const iso = toISODate(d);
                  const status = availability[iso];

                  const fullyBooked =
                    status &&
                    (status.day === 'booked' ||
                      status.day === 'closed') &&
                    (status.night === 'booked' ||
                      status.night === 'closed');

                  const isSelected =
                    selectedDate === iso;

                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={fullyBooked}
                      onClick={() =>
                        setSelectedDate(iso)
                      }
                      className={`
                        flex-shrink-0
                        flex
                        flex-col
                        items-center
                        justify-center
                        h-16
                        w-14
                        rounded-md
                        border
                        font-body-md
                        text-body-md
                        transition-colors
                        ${
                          isSelected
                            ? 'border-primary bg-secondary-container/40 text-primary'
                            : fullyBooked
                              ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                              : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                        }
                      `}
                    >
                      <span className="font-label-sm text-label-sm">
                        {DAY_LABELS[d.getDay()]}
                      </span>

                      <span className="font-semibold">
                        {d.getDate()}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="font-body-md text-body-md font-semibold text-on-surface mb-3">
                Stay Type
              </p>

              <div className="grid grid-cols-2 gap-3 mb-6">

                <button
                  type="button"
                  disabled={isDayBooked}
                  onClick={() =>
                    setSelectedType('day')
                  }
                  className={`
                    relative
                    rounded-md
                    border
                    px-4
                    py-3
                    font-body-md
                    text-body-md
                    font-medium
                    transition-colors
                    ${
                      selectedType === 'day'
                        ? 'border-primary text-primary bg-secondary-container/30'
                        : isDayBooked
                          ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                          : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                    }
                  `}
                >
                  Day Stay
                </button>

                <button
                  type="button"
                  disabled={isNightBooked}
                  onClick={() =>
                    setSelectedType('night')
                  }
                  className={`
                    relative
                    rounded-md
                    border
                    px-4
                    py-3
                    font-body-md
                    text-body-md
                    font-medium
                    transition-colors
                    ${
                      selectedType === 'night'
                        ? 'border-primary text-primary bg-secondary-container/30'
                        : isNightBooked
                          ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                          : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                    }
                  `}
                >
                  Night Stay
                </button>

              </div>

              <button
                type="button"
                disabled={!canBook || !selectedDate}
                onClick={handleBookNow}
                className="
                  w-full
                  bg-primary
                  text-on-primary
                  rounded-full
                  px-8
                  py-4
                  font-body-md
                  text-body-md
                  font-semibold
                  hover:bg-primary/90
                  transition-colors
                  disabled:opacity-50
                  disabled:cursor-not-allowed
                "
              >
                {canBook ? 'Book Now' : 'Not Available'}
              </button>

              <p className="text-center font-label-sm text-label-sm text-on-surface-variant mt-2">
                You won't be charged yet.
              </p>
            </aside>
          </div>
        </section>
      </main>

      <Footer />

      {/* ========================================================
          MOBILE FIXED BOOKING BAR
          ======================================================== */}
      <div
        className="
          md:hidden
          fixed
          bottom-0
          left-0
          right-0
          z-50
          bg-surface
          border-t
          border-outline-variant/20
          shadow-[0_-8px_30px_rgba(0,0,0,0.08)]
          px-4
          pt-3
          pb-[calc(12px+env(safe-area-inset-bottom))]
        "
      >
        <div className="flex items-center gap-3">

          {/* ==================================================
              DATE + STAY TYPE
              ================================================== */}
          <div className="flex items-center gap-3 min-w-0 flex-1">

            {/* DATE BUTTON */}
            <button
              type="button"
              onClick={scrollToDates}
              className="
                flex
                items-center
                gap-2
                min-w-0
                text-left
                flex-1
              "
            >
              <span
                className="
                  flex
                  items-center
                  justify-center
                  h-10
                  w-10
                  rounded-full
                  bg-secondary-container
                  text-primary
                  flex-shrink-0
                "
              >
                <span className="material-symbols-outlined text-[21px]">
                  calendar_month
                </span>
              </span>

              <div className="min-w-0">
                <p className="font-semibold text-[14px] text-on-surface truncate">
                  {selectedDate
                    ? new Date(
                        `${selectedDate}T00:00:00`
                      ).toLocaleDateString('en-US', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })
                    : 'Select date'}
                </p>

                <p className="text-[12px] text-on-surface-variant">
                  Date
                </p>
              </div>
            </button>

            {/* DIVIDER */}
            <div className="h-9 w-px bg-outline-variant/30 flex-shrink-0" />

            {/* STAY TYPE BUTTON */}
            <button
              type="button"
              onClick={scrollToStayType}
              className="
                min-w-0
                text-left
                flex-shrink-0
              "
            >
              <p className="font-semibold text-[13px] text-on-surface truncate">
                {selectedType === 'night'
                  ? 'Night Stay'
                  : 'Day Stay'}
              </p>

              <p className="text-[12px] text-on-surface-variant">
                Stay type
              </p>
            </button>
          </div>

          {/* ==================================================
              BOOK NOW
              ================================================== */}
          <button
            type="button"
            disabled={!canBook || !selectedDate}
            onClick={handleBookNow}
            className="
              flex-shrink-0
              bg-primary
              text-on-primary
              rounded-full
              px-5
              py-3.5
              font-semibold
              text-[14px]
              flex
              items-center
              gap-1.5
              disabled:opacity-50
              disabled:cursor-not-allowed
            "
          >
            {canBook ? 'Book Now' : 'Unavailable'}

            <span className="material-symbols-outlined text-[19px]">
              arrow_forward
            </span>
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
          PHOTO VIEWER
          ======================================================== */}
      {showAllPhotos && allPhotos.length > 0 && (
        <div
          className="
            fixed
            inset-0
            z-[60]
            bg-inverse-surface/95
            flex
            items-center
            justify-center
          "
          onClick={() => setShowAllPhotos(false)}
        >
          {/* Close */}
          <button
            type="button"
            aria-label="Close photo viewer"
            onClick={() => setShowAllPhotos(false)}
            className="
              absolute
              top-4
              right-4
              md:top-6
              md:right-6
              z-10
              flex
              items-center
              justify-center
              h-11
              w-11
              rounded-full
              bg-surface/90
              text-on-surface
            "
          >
            <span className="material-symbols-outlined">
              close
            </span>
          </button>

          {/* Counter */}
          <span
            className="
              absolute
              top-4
              left-4
              md:top-6
              md:left-6
              z-10
              text-inverse-on-surface
              bg-inverse-surface/50
              rounded-full
              px-4
              py-1.5
            "
          >
            {photoIndex + 1} / {allPhotos.length}
          </span>

          {/* Image */}
          <div
            className="
              relative
              w-full
              h-full
              flex
              items-center
              justify-center
              px-4
              md:px-20
              py-16
            "
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <img
              src={allPhotos[photoIndex]?.url}
              alt={`${homestay.title} photo ${
                photoIndex + 1
              }`}
              className="
                max-w-full
                max-h-full
                w-auto
                h-auto
                object-contain
                rounded-md
                select-none
              "
              draggable={false}
            />
          </div>

          {/* Navigation */}
          {allPhotos.length > 1 && (
            <>
              {/* Desktop previous */}
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrevPhoto();
                }}
                className="
                  hidden
                  md:flex
                  absolute
                  left-4
                  lg:left-8
                  top-1/2
                  -translate-y-1/2
                  z-10
                  items-center
                  justify-center
                  h-12
                  w-12
                  rounded-full
                  bg-surface/90
                  text-on-surface
                "
              >
                <span className="material-symbols-outlined">
                  chevron_left
                </span>
              </button>

              {/* Desktop next */}
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  showNextPhoto();
                }}
                className="
                  hidden
                  md:flex
                  absolute
                  right-4
                  lg:right-8
                  top-1/2
                  -translate-y-1/2
                  z-10
                  items-center
                  justify-center
                  h-12
                  w-12
                  rounded-full
                  bg-surface/90
                  text-on-surface
                "
              >
                <span className="material-symbols-outlined">
                  chevron_right
                </span>
              </button>

              {/* Mobile navigation */}
              <div className="md:hidden absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-4">

                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrevPhoto();
                  }}
                  className="
                    flex
                    items-center
                    justify-center
                    h-10
                    w-10
                    rounded-full
                    bg-surface/90
                    text-on-surface
                  "
                >
                  <span className="material-symbols-outlined">
                    chevron_left
                  </span>
                </button>

                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    showNextPhoto();
                  }}
                  className="
                    flex
                    items-center
                    justify-center
                    h-10
                    w-10
                    rounded-full
                    bg-surface/90
                    text-on-surface
                  "
                >
                  <span className="material-symbols-outlined">
                    chevron_right
                  </span>
                </button>

              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}