import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { getHomestayById, getAvailability } from '../api/homestayApi';
import { listFavoriteIds, addFavorite, removeFavorite } from '../api/favoriteApi';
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

  const [availability, setAvailability] = useState({}); // date -> { day: status, night: status }
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedType, setSelectedType] = useState('day');
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const touchStartXRef = useRef(null);

  const dateStrip = useMemo(() => buildDateStrip(new Date(), DATE_STRIP_LENGTH), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getHomestayById(id)
      .then((res) => {
        if (!cancelled) setHomestay(res.data);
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
  }, [id]);

  useEffect(() => {
    const from = toISODate(dateStrip[0]);
    const to = toISODate(dateStrip[dateStrip.length - 1]);
    getAvailability(id, from, to)
      .then((res) => {
        const map = {};
        res.data.slots.forEach((s) => {
          map[s.date] = { day: s.day?.status || 'available', night: s.night?.status || 'available' };
        });
        setAvailability(map);
        const firstOpen = dateStrip.find((d) => {
          const iso = toISODate(d);
          const dayStatus = map[iso]?.day || 'available';
          const nightStatus = map[iso]?.night || 'available';
          return dayStatus === 'available' || nightStatus === 'available';
        });
        setSelectedDate(toISODate(firstOpen || dateStrip[0]));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated) return;
    listFavoriteIds()
      .then((res) => setIsFavorite(res.data.includes(id)))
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
      next ? await addFavorite(id) : await removeFavorite(id);
    } catch {
      setIsFavorite(!next);
    }
  };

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

  if (loading) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-on-surface-variant">Loading homestay…</p>
        </main>
        <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
      </div>
    );
  }

  if (error || !homestay) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-error">{error || 'Homestay not found.'}</p>
        </main>
        <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
      </div>
    );
  }

  const gallery = homestay.images || [];
  const allPhotos = [homestay.coverImage, ...gallery].filter(Boolean);

  const showPrevPhoto = () => {
    setPhotoIndex((i) => (i === 0 ? allPhotos.length - 1 : i - 1));
  };

  const showNextPhoto = () => {
    setPhotoIndex((i) => (i === allPhotos.length - 1 ? 0 : i + 1));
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
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const SWIPE_THRESHOLD = 50;
    if (deltaX > SWIPE_THRESHOLD) {
      showPrevPhoto();
    } else if (deltaX < -SWIPE_THRESHOLD) {
      showNextPhoto();
    }
    touchStartXRef.current = null;
  };

  const selectedStatus = selectedDate ? availability[selectedDate] : null;
  const isDayBooked = selectedStatus?.day === 'booked' || selectedStatus?.day === 'closed';
  const isNightBooked = selectedStatus?.night === 'booked' || selectedStatus?.night === 'closed';
  const canBook = selectedType === 'day' ? !isDayBooked : !isNightBooked;

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-8">
          {/* Gallery */}

{/* Mobile: one photo at a time */}
<div className="md:hidden mb-8">
  <div
    className="relative rounded-lg overflow-hidden aspect-[4/3]"
    onTouchStart={handleTouchStart}
    onTouchEnd={handleTouchEnd}
  >
    <img
      src={allPhotos[photoIndex]?.url}
      alt={`${homestay.title} photo ${photoIndex + 1}`}
      className="w-full h-full object-cover select-none"
      draggable={false}
    />

    {allPhotos.length > 1 && (
      <>
        {/* Previous */}
        <button
          type="button"
          aria-label="Previous photo"
          onClick={showPrevPhoto}
          className="absolute left-3 top-1/2 -translate-y-1/2
                     h-10 w-10 rounded-full bg-surface/90
                     flex items-center justify-center shadow-md"
        >
          <span className="material-symbols-outlined">
            chevron_left
          </span>
        </button>

        {/* Next */}
        <button
          type="button"
          aria-label="Next photo"
          onClick={showNextPhoto}
          className="absolute right-3 top-1/2 -translate-y-1/2
                     h-10 w-10 rounded-full bg-surface/90
                     flex items-center justify-center shadow-md"
        >
          <span className="material-symbols-outlined">
            chevron_right
          </span>
        </button>

        {/* Photo counter */}
        <span
          className="absolute bottom-3 right-3
                     bg-inverse-surface/70 text-inverse-on-surface
                     rounded-full px-3 py-1 text-sm"
        >
          {photoIndex + 1} / {allPhotos.length}
        </span>
      </>
    )}
  </div>
</div>

{/* Desktop: keep existing gallery */}
<div className="hidden md:grid md:grid-cols-[1.5fr_1fr_1fr] md:grid-rows-2 gap-4 mb-10 md:h-[480px]">
  <div className="rounded-lg overflow-hidden md:col-start-1 md:row-start-1 md:row-span-2">
    <img
      src={homestay.coverImage?.url}
      alt={homestay.title}
      className="w-full h-full object-cover"
    />
  </div>

  {gallery[0] && (
    <div className="rounded-lg overflow-hidden md:col-start-2 md:row-start-1">
      <img
        src={gallery[0].url}
        alt=""
        className="w-full h-full object-cover"
      />
    </div>
  )}

  {gallery[1] && (
    <div className="rounded-lg overflow-hidden md:col-start-3 md:row-start-1">
      <img
        src={gallery[1].url}
        alt=""
        className="w-full h-full object-cover"
      />
    </div>
  )}

  <div className="relative rounded-lg overflow-hidden md:col-start-2 md:col-span-2 md:row-start-2">
    {gallery[2] && (
      <img
        src={gallery[2].url}
        alt=""
        className="w-full h-full object-cover"
      />
    )}

    {gallery.length > 0 && (
      <button
        onClick={openPhotoViewer}
        className="absolute bottom-4 right-4 inline-flex items-center gap-2
                   bg-surface rounded-full px-4 py-2
                   font-body-md text-body-md font-semibold
                   text-on-surface shadow-md"
      >
        <span className="material-symbols-outlined text-[18px]">
          grid_view
        </span>
        Show All Photos
      </button>
    )}
  </div>
</div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10 pb-section-padding">
            {/* Left: info */}
            <div>
              <div className="flex items-start justify-between gap-4 mb-2">
                <h1 className="min-w-0 font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-on-surface break-words">
                  {homestay.title}
                </h1>
                <button
                  aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  onClick={handleToggleFavorite}
                  className={`flex-shrink-0 flex items-center justify-center h-11 w-11 rounded-full bg-surface-container-low transition-colors ${
                    isFavorite ? 'text-error' : 'text-on-surface hover:text-error'
                  }`}
                >
                  <span className={`material-symbols-outlined ${isFavorite ? 'filled' : ''}`}>favorite</span>
                </button>
              </div>

              {homestay.address && (
                <p className="flex items-center gap-1 font-body-md text-body-md text-on-surface-variant mb-3">
                  <span className="material-symbols-outlined text-[18px]">location_on</span>
                  {homestay.address}
                </p>
              )}

              <div className="flex items-center flex-wrap gap-3 mb-6">
                {homestay.owner?.fullName && (
                  <span className="flex items-center gap-1 font-body-md text-body-md text-on-surface-variant">
                    <span className="material-symbols-outlined text-[18px]">person</span>
                    Hosted by {homestay.owner.fullName}
                  </span>
                )}
                {homestay.maxGuests && (
                  <span className="inline-flex items-center gap-1 bg-secondary-container text-on-secondary-container rounded-full px-3 py-1 font-label-sm text-label-sm">
                    <span className="material-symbols-outlined text-[16px]">group</span>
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

            {/* Right: booking sidebar */}
            <aside className="lg:sticky lg:top-24 h-fit bg-surface rounded-lg shadow-card p-6">
              <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
                Pricing &amp; Additional Charges
              </h2>
              <div className="flex justify-between items-center mb-2">
                <span className="font-body-md text-body-md text-on-surface">Day Stay</span>
                <span className="font-body-md text-body-md text-on-surface">
                  <span className="font-semibold">₹{homestay.dayPrice}</span>/person
                </span>
              </div>
              <div className="flex justify-between items-center mb-4">
                <span className="font-body-md text-body-md text-on-surface">Night Stay</span>
                <span className="font-body-md text-body-md text-on-surface">
                  <span className="font-semibold">₹{homestay.nightPrice}</span>/person
                </span>
              </div>

              {(homestay.kitchenCharge > 0 || homestay.boatPickupCharge > 0) && (
                <>
                  <p className="font-body-md text-body-md font-semibold text-on-surface mt-4 mb-1">
                    Optional Charges
                  </p>
                  <p className="font-label-sm text-label-sm text-on-surface-variant mb-2">
                    Not included in the booking total.
                  </p>
                  {homestay.kitchenCharge > 0 && (
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-body-md text-body-md text-on-surface">Kitchen Usage</span>
                      <span className="font-body-md text-body-md font-semibold text-on-surface">
                        ₹{homestay.kitchenCharge}
                      </span>
                    </div>
                  )}
                  {homestay.boatPickupCharge > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="font-body-md text-body-md text-on-surface">Boat Pickup &amp; Drop</span>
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
                    status && (status.day === 'booked' || status.day === 'closed') &&
                    (status.night === 'booked' || status.night === 'closed');
                  const isSelected = selectedDate === iso;
                  return (
                    <button
                      key={iso}
                      disabled={fullyBooked}
                      onClick={() => setSelectedDate(iso)}
                      className={`flex-shrink-0 flex flex-col items-center justify-center h-16 w-14 rounded-md border font-body-md text-body-md transition-colors ${
                        isSelected
                          ? 'border-primary bg-secondary-container/40 text-primary'
                          : fullyBooked
                            ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                            : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="font-label-sm text-label-sm">{DAY_LABELS[d.getDay()]}</span>
                      <span className="font-semibold">{d.getDate()}</span>
                    </button>
                  );
                })}
              </div>

              <p className="font-body-md text-body-md font-semibold text-on-surface mb-3">Stay Type</p>
              <div className="grid grid-cols-2 gap-3 mb-6">
                <button
                  disabled={isDayBooked}
                  onClick={() => setSelectedType('day')}
                  className={`relative rounded-md border px-4 py-3 font-body-md text-body-md font-medium transition-colors ${
                    selectedType === 'day'
                      ? 'border-primary text-primary bg-secondary-container/30'
                      : isDayBooked
                        ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                        : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {selectedType === 'day' && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-on-primary text-[10px] font-semibold px-2 py-0.5 rounded-full">
                      SELECTED
                    </span>
                  )}
                  Day Stay
                </button>
                <button
                  disabled={isNightBooked}
                  onClick={() => setSelectedType('night')}
                  className={`relative rounded-md border px-4 py-3 font-body-md text-body-md font-medium transition-colors ${
                    selectedType === 'night'
                      ? 'border-primary text-primary bg-secondary-container/30'
                      : isNightBooked
                        ? 'border-outline-variant/40 text-outline-variant cursor-not-allowed'
                        : 'border-outline-variant text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {selectedType === 'night' && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-on-primary text-[10px] font-semibold px-2 py-0.5 rounded-full">
                      SELECTED
                    </span>
                  )}
                  Night Stay
                </button>
              </div>

              <button
                disabled={!canBook || !selectedDate}
                onClick={handleBookNow}
                className="w-full bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
      <div className="h-16 md:hidden" />
      <BottomNav />

      {showAllPhotos && allPhotos.length > 0 && (
        <div
          className="fixed inset-0 z-[60] bg-inverse-surface/95 flex items-center justify-center"
          onClick={() => setShowAllPhotos(false)}
        >
          <button
            aria-label="Close photo viewer"
            onClick={() => setShowAllPhotos(false)}
            className="absolute top-4 right-4 md:top-6 md:right-6 z-10 flex items-center justify-center h-11 w-11 rounded-full bg-surface/90 text-on-surface hover:bg-surface transition-colors"
          >
            <span className="material-symbols-outlined">close</span>
          </button>

          <span className="absolute top-4 left-4 md:top-6 md:left-6 z-10 font-body-md text-body-md text-inverse-on-surface bg-inverse-surface/50 rounded-full px-4 py-1.5">
            {photoIndex + 1} / {allPhotos.length}
          </span>

          {allPhotos.length > 1 && (
            <button
              aria-label="Previous photo"
              onClick={(e) => {
                e.stopPropagation();
                showPrevPhoto();
              }}
              className="hidden md:flex absolute left-4 lg:left-8 top-1/2 -translate-y-1/2 z-10 items-center justify-center h-12 w-12 rounded-full bg-surface/90 text-on-surface hover:bg-surface transition-colors"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
          )}

          <div
            className="relative w-full h-full flex items-center justify-center px-4 md:px-20 py-16"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <img
              src={allPhotos[photoIndex]?.url}
              alt={`${homestay.title} photo ${photoIndex + 1}`}
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-md select-none"
              draggable={false}
            />
          </div>

          {allPhotos.length > 1 && (
            <button
              aria-label="Next photo"
              onClick={(e) => {
                e.stopPropagation();
                showNextPhoto();
              }}
              className="hidden md:flex absolute right-4 lg:right-8 top-1/2 -translate-y-1/2 z-10 items-center justify-center h-12 w-12 rounded-full bg-surface/90 text-on-surface hover:bg-surface transition-colors"
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          )}

          {allPhotos.length > 1 && (
            <div className="md:hidden absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-4">
              <button
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrevPhoto();
                }}
                className="flex items-center justify-center h-10 w-10 rounded-full bg-surface/90 text-on-surface"
              >
                <span className="material-symbols-outlined">chevron_left</span>
              </button>
              <button
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  showNextPhoto();
                }}
                className="flex items-center justify-center h-10 w-10 rounded-full bg-surface/90 text-on-surface"
              >
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
