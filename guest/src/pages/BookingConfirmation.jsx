import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';

import { getHomestayById } from '../api/homestayApi';
import { initiateBooking } from '../api/bookingApi';
import { useAuth } from '../context/AuthContext';

function formatDate(dateStr) {
  if (!dateStr) return '';

  const d = new Date(`${dateStr}T00:00:00`);

  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function BookingConfirmation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const homestayId = searchParams.get('homestayId');
  const date = searchParams.get('date');
  const type = searchParams.get('type');

  const [homestay, setHomestay] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Default guest count = 4
  const [guestCount, setGuestCount] = useState(4);

  const [contactPhone, setContactPhone] = useState('');

  // PayU
  const payuFormRef = useRef(null);
  const [payuData, setPayuData] = useState(null);

  /* ============================================================
     LOAD HOMESTAY
     ============================================================ */

  useEffect(() => {
    if (!homestayId) {
      setError('Missing homestay selection.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    getHomestayById(homestayId)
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
  }, [homestayId]);

  /* ============================================================
     PHONE
     ============================================================ */

  useEffect(() => {
    if (user?.phone) {
      setContactPhone(user.phone);
    }
  }, [user]);

  /* ============================================================
     PAYU AUTO SUBMIT
     ============================================================ */

  useEffect(() => {
    if (payuData && payuFormRef.current) {
      payuFormRef.current.submit();
    }
  }, [payuData]);

  /* ============================================================
     CALCULATIONS
     ============================================================ */

  const perPersonPrice = homestay
    ? type === 'night'
      ? homestay.nightPrice
      : homestay.dayPrice
    : 0;

  const totalStayAmount = perPersonPrice * guestCount;

  const ADVANCE_PER_SLOT = 500;

  const remainingAmount =
    totalStayAmount - ADVANCE_PER_SLOT;

  const isNightStay = type === 'night';

  /* ============================================================
     GUEST CONTROLS
     ============================================================ */

  const decreaseGuests = () => {
    setGuestCount((count) =>
      Math.max(1, count - 1)
    );
  };

  const increaseGuests = () => {
    setGuestCount((count) =>
      homestay?.maxGuests
        ? Math.min(homestay.maxGuests, count + 1)
        : count + 1
    );
  };

  /* ============================================================
     PAYMENT
     ============================================================ */

  const handlePay = async () => {
    if (!contactPhone) {
      setSubmitError('Phone number is required.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const initRes = await initiateBooking({
        homestayId,
        slots: [
          {
            date,
            period: type,
          },
        ],
        guestCount,
        contactPhone,
      });

      const {
        payuParams,
        payuEndpoint,
      } = initRes.data;

      setPayuData({
        params: payuParams,
        endpoint: payuEndpoint,
      });
    } catch (err) {
      setSubmitError(
        err.message ||
          'Something went wrong. Please try again.'
      );

      setSubmitting(false);
    }
  };

  /* ============================================================
     LOADING
     ============================================================ */

  if (loading) {
    return (
      <div className="bg-background min-h-screen flex flex-col">

        {/* Desktop Header */}
        <div className="hidden md:block">
          <Header />
        </div>

        {/* Mobile Header */}
        <div
          className="
            md:hidden
            h-[64px]
            px-4
            flex
            items-center
            justify-between
            bg-surface
            border-b
            border-outline-variant/10
          "
        >
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="
              flex
              items-center
              justify-center
              h-10
              w-10
              text-on-surface
              flex-shrink-0
            "
          >
            <span className="material-symbols-outlined text-[26px]">
              arrow_back
            </span>
          </button>

          <div className="flex-1 flex justify-center">
            <span className="
              font-semibold
              italic
              text-[22px]
              text-on-surface
            ">
              PhumdhíX
            </span>
          </div>

          <div className="h-10 w-10 flex-shrink-0" />
        </div>

        <main className="flex-grow flex items-center justify-center">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Loading…
          </p>
        </main>

        <Footer />
      </div>
    );
  }

  /* ============================================================
     ERROR
     ============================================================ */

  if (error || !homestay) {
    return (
      <div className="bg-background min-h-screen flex flex-col">

        {/* Desktop Header */}
        <div className="hidden md:block">
          <Header />
        </div>

        {/* Mobile Header */}
        <div
          className="
            md:hidden
            h-[64px]
            px-4
            flex
            items-center
            justify-between
            bg-surface
            border-b
            border-outline-variant/10
          "
        >
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="
              flex
              items-center
              justify-center
              h-10
              w-10
              text-on-surface
            "
          >
            <span className="material-symbols-outlined text-[26px]">
              arrow_back
            </span>
          </button>

          <div className="flex-1 flex justify-center">
            <span className="
              font-semibold
              italic
              text-[22px]
              text-on-surface
            ">
              PhumdhíX
            </span>
          </div>

          <div className="h-10 w-10" />
        </div>

        <main className="flex-grow flex items-center justify-center px-5">
          <p className="font-body-md text-body-md text-error text-center">
            {error || 'Homestay not found.'}
          </p>
        </main>

        <Footer />
      </div>
    );
  }

  return (
    <div className="
      bg-background
      text-on-background
      antialiased
      min-h-screen
      flex
      flex-col
    ">

      {/* ========================================================
          DESKTOP HEADER
          ======================================================== */}

      <div className="hidden md:block">
        <Header />
      </div>

      {/* ========================================================
          MOBILE HEADER
          ======================================================== */}

      <div
        className="
          md:hidden
          h-[64px]
          px-4
          flex
          items-center
          justify-between
          bg-surface
          border-b
          border-outline-variant/10
          flex-shrink-0
        "
      >

        {/* Back */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="
            flex
            items-center
            justify-center
            h-10
            w-10
            text-on-surface
            flex-shrink-0
          "
        >
          <span className="material-symbols-outlined text-[26px]">
            arrow_back
          </span>
        </button>

        {/* Center Logo */}
        <div className="flex-1 flex justify-center">
          <span
            className="
              font-semibold
              italic
              text-[22px]
              text-on-surface
            "
          >
            PhumdhíX
          </span>
        </div>

        {/* Right Spacer */}
        <div className="h-10 w-10 flex-shrink-0" />

      </div>

      {/* ========================================================
          PAYU FORM
          ======================================================== */}

      {payuData && (
        <form
          ref={payuFormRef}
          method="POST"
          action={payuData.endpoint}
          style={{ display: 'none' }}
          aria-hidden="true"
        >
          {Object.entries(payuData.params).map(
            ([name, value]) => (
              <input
                key={name}
                type="hidden"
                name={name}
                value={value ?? ''}
              />
            )
          )}
        </form>
      )}

      {/* ========================================================
          MAIN
          ======================================================== */}

      <main className="flex-grow">

        {/* ======================================================
            MOBILE
            ====================================================== */}

        <div className="md:hidden">

          <section className="
            px-4
            pt-6
            pb-44
          ">

            {/* ==================================================
                TITLE
                ================================================== */}

            <div className="mb-6">

              <h1
                className="
                  font-display-lg-mobile
                  text-display-lg-mobile
                  text-primary
                  leading-tight
                  mb-2
                "
              >
                Confirm your booking
              </h1>

              <p className="
                text-[15px]
                leading-relaxed
                text-on-surface-variant
              ">
                Review your details and complete the payment
                to confirm your stay.
              </p>

            </div>

            {/* ==================================================
                HOMESTAY CARD
                ================================================== */}

            <section
              className="
                bg-surface
                rounded-[24px]
                shadow-card
                border
                border-outline-variant/10
                p-3
                mb-5
              "
            >

              <div className="
                flex
                gap-4
                items-center
              ">

                {/* Image */}

                <img
                  src={homestay.coverImage?.url}
                  alt={homestay.title}
                  className="
                    h-[108px]
                    w-[108px]
                    rounded-[18px]
                    object-cover
                    flex-shrink-0
                  "
                />

                {/* Details */}

                <div className="
                  min-w-0
                  flex-1
                ">

                  <h2 className="
                    text-[20px]
                    leading-tight
                    font-semibold
                    text-on-surface
                    mb-2
                  ">
                    {homestay.title}
                  </h2>

                  {homestay.address && (
                    <p className="
                      flex
                      items-start
                      gap-1
                      text-[13px]
                      leading-snug
                      text-on-surface-variant
                      mb-3
                    ">
                      <span className="
                        material-symbols-outlined
                        text-[17px]
                        text-error
                        flex-shrink-0
                      ">
                        location_on
                      </span>

                      <span>
                        {homestay.address}
                      </span>
                    </p>
                  )}

                  {homestay.owner?.fullName && (
                    <div className="
                      flex
                      items-center
                      gap-2
                    ">

                      <span className="
                        flex
                        items-center
                        justify-center
                        h-8
                        w-8
                        rounded-full
                        bg-secondary-container
                        text-primary
                        flex-shrink-0
                      ">
                        <span className="material-symbols-outlined text-[17px]">
                          person
                        </span>
                      </span>

                      <span className="
                        text-[13px]
                        font-semibold
                        text-on-surface
                        truncate
                      ">
                        Hosted by {homestay.owner.fullName}
                      </span>

                    </div>
                  )}

                </div>

              </div>

            </section>

            {/* ==================================================
                NUMBER OF GUESTS
                ================================================== */}

            <section
              className="
                bg-surface
                rounded-[24px]
                shadow-card
                border
                border-outline-variant/10
                p-5
                mb-5
              "
            >

              <div className="
                flex
                items-start
                gap-3
                mb-5
              ">

                <span className="
                  flex
                  items-center
                  justify-center
                  h-10
                  w-10
                  rounded-full
                  bg-secondary-container
                  text-primary
                  flex-shrink-0
                ">
                  <span className="material-symbols-outlined">
                    group
                  </span>
                </span>

                <div>

                  <h2 className="
                    text-[20px]
                    font-semibold
                    text-on-surface
                    leading-tight
                  ">
                    Number of Guests
                  </h2>

                  <p className="
                    text-[14px]
                    text-on-surface-variant
                    mt-1
                  ">
                    Select the number of guests for your stay.
                  </p>

                </div>

              </div>

              {/* Guest Selector */}

              <div className="
                flex
                items-center
                justify-between
                rounded-[20px]
                border
                border-outline-variant/40
                px-5
                py-3
                mb-3
              ">

                <span className="
                  text-[16px]
                  font-semibold
                  text-on-surface
                ">
                  Guests
                </span>

                <div className="
                  flex
                  items-center
                  gap-5
                ">

                  {/* Minus */}

                  <button
                    type="button"
                    aria-label="Decrease guests"
                    disabled={guestCount <= 1}
                    onClick={decreaseGuests}
                    className="
                      flex
                      items-center
                      justify-center
                      h-11
                      w-11
                      rounded-full
                      border
                      border-outline-variant
                      text-primary
                      disabled:opacity-40
                    "
                  >
                    <span className="material-symbols-outlined text-[24px]">
                      remove
                    </span>
                  </button>

                  {/* Count */}

                  <span className="
                    text-[18px]
                    font-semibold
                    text-on-surface
                    w-5
                    text-center
                  ">
                    {guestCount}
                  </span>

                  {/* Plus */}

                  <button
                    type="button"
                    aria-label="Increase guests"
                    disabled={
                      homestay.maxGuests
                        ? guestCount >= homestay.maxGuests
                        : false
                    }
                    onClick={increaseGuests}
                    className="
                      flex
                      items-center
                      justify-center
                      h-11
                      w-11
                      rounded-full
                      border
                      border-primary
                      text-primary
                      disabled:opacity-40
                    "
                  >
                    <span className="material-symbols-outlined text-[24px]">
                      add
                    </span>
                  </button>

                </div>

              </div>

              {homestay.maxGuests && (
                <p className="
                  flex
                  items-center
                  gap-2
                  text-[13px]
                  text-on-surface-variant
                  px-1
                ">
                  <span className="material-symbols-outlined text-[17px]">
                    info
                  </span>

                  Maximum {homestay.maxGuests} guests allowed.
                </p>
              )}

            </section>

            {/* ==================================================
                YOUR TRIP
                ================================================== */}

            <section
              className="
                bg-surface
                rounded-[24px]
                shadow-card
                border
                border-outline-variant/10
                p-5
                mb-5
              "
            >

              <div className="
                flex
                items-start
                gap-3
                mb-5
              ">

                <span className="
                  flex
                  items-center
                  justify-center
                  h-10
                  w-10
                  rounded-full
                  bg-secondary-container
                  text-primary
                  flex-shrink-0
                ">
                  <span className="material-symbols-outlined">
                    calendar_month
                  </span>
                </span>

                <div>

                  <h2 className="
                    text-[20px]
                    font-semibold
                    text-on-surface
                    leading-tight
                  ">
                    Your Trip
                  </h2>

                  <p className="
                    text-[14px]
                    text-on-surface-variant
                    mt-1
                  ">
                    Here are your selected details.
                  </p>

                </div>

              </div>

              <div className="
                grid
                grid-cols-2
                gap-3
              ">

                {/* Date */}

                <div className="
                  bg-surface-container-low
                  rounded-[18px]
                  p-4
                  min-w-0
                ">

                  <div className="
                    flex
                    items-center
                    gap-3
                  ">

                    <span className="
                      flex
                      items-center
                      justify-center
                      h-11
                      w-11
                      rounded-full
                      bg-secondary-container
                      text-primary
                      flex-shrink-0
                    ">
                      <span className="material-symbols-outlined">
                        calendar_today
                      </span>
                    </span>

                    <div className="min-w-0">

                      <p className="
                        text-[11px]
                        uppercase
                        tracking-wide
                        text-on-surface-variant
                        mb-1
                      ">
                        Dates
                      </p>

                      <p className="
                        text-[15px]
                        font-semibold
                        text-on-surface
                        leading-snug
                      ">
                        {formatDate(date)}
                      </p>

                    </div>

                  </div>

                </div>

                {/* Stay Type */}

                <div className="
                  bg-surface-container-low
                  rounded-[18px]
                  p-4
                  min-w-0
                ">

                  <div className="
                    flex
                    items-center
                    gap-3
                  ">

                    <span className="
                      flex
                      items-center
                      justify-center
                      h-11
                      w-11
                      rounded-full
                      bg-secondary-container
                      text-primary
                      flex-shrink-0
                    ">
                      <span className="material-symbols-outlined">
                        home
                      </span>
                    </span>

                    <div className="min-w-0">

                      <p className="
                        text-[11px]
                        uppercase
                        tracking-wide
                        text-on-surface-variant
                        mb-1
                      ">
                        Stay Type
                      </p>

                      <p className="
                        text-[15px]
                        font-semibold
                        text-on-surface
                      ">
                        {isNightStay
                          ? 'Night Stay'
                          : 'Day Stay'}
                      </p>

                    </div>

                  </div>

                </div>

              </div>

            </section>

            {/* ==================================================
                ADDITIONAL CHARGES
                ================================================== */}

            {(homestay.kitchenCharge > 0 ||
              homestay.boatPickupCharge > 0) && (
              <section
                className="
                  bg-surface
                  rounded-[24px]
                  shadow-card
                  border
                  border-outline-variant/10
                  p-5
                  mb-5
                "
              >

                <div className="
                  flex
                  items-start
                  gap-3
                  mb-5
                ">

                  <span className="
                    flex
                    items-center
                    justify-center
                    h-10
                    w-10
                    rounded-full
                    bg-secondary-container
                    text-primary
                    flex-shrink-0
                  ">
                    <span className="material-symbols-outlined">
                      description
                    </span>
                  </span>

                  <div>

                    <h2 className="
                      text-[20px]
                      font-semibold
                      text-on-surface
                      leading-tight
                    ">
                      Additional Charges
                    </h2>

                    <p className="
                      text-[14px]
                      text-on-surface-variant
                      mt-1
                    ">
                      Optional — paid separately
                    </p>

                  </div>

                </div>

                <div className="
                  flex
                  flex-col
                  gap-3
                ">

                  {/* Kitchen */}

                  {homestay.kitchenCharge > 0 && (
                    <div className="
                      flex
                      items-center
                      justify-between
                      gap-3
                      bg-surface-container-low
                      rounded-[16px]
                      px-4
                      py-3
                    ">

                      <span className="
                        flex
                        items-center
                        gap-3
                        text-[15px]
                        text-on-surface
                      ">
                        <span className="material-symbols-outlined text-[20px] text-primary">
                          kitchen
                        </span>

                        Kitchen Usage
                      </span>

                      <span className="
                        text-[15px]
                        font-semibold
                        text-on-surface
                      ">
                        ₹{homestay.kitchenCharge}
                      </span>

                    </div>
                  )}

                  {/* Boat */}

                  {homestay.boatPickupCharge > 0 && (
                    <div className="
                      flex
                      items-center
                      justify-between
                      gap-3
                      bg-surface-container-low
                      rounded-[16px]
                      px-4
                      py-3
                    ">

                      <span className="
                        flex
                        items-center
                        gap-3
                        text-[15px]
                        text-on-surface
                      ">
                        <span className="material-symbols-outlined text-[20px] text-primary">
                          directions_boat
                        </span>

                        Boat Pickup &amp; Drop
                      </span>

                      <span className="
                        text-[15px]
                        font-semibold
                        text-on-surface
                      ">
                        ₹{homestay.boatPickupCharge}
                      </span>

                    </div>
                  )}

                </div>

              </section>
            )}

            {/* ==================================================
                BOOKING SUMMARY
                ================================================== */}

            <section
              className="
                bg-surface
                rounded-[24px]
                shadow-card
                border
                border-outline-variant/10
                p-5
                mb-5
              "
            >

              <div className="
                flex
                items-start
                gap-3
                mb-5
              ">

                <span className="
                  flex
                  items-center
                  justify-center
                  h-10
                  w-10
                  rounded-full
                  bg-primary
                  text-on-primary
                  flex-shrink-0
                ">
                  <span className="material-symbols-outlined">
                    currency_rupee
                  </span>
                </span>

                <div>

                  <h2 className="
                    text-[20px]
                    font-semibold
                    text-on-surface
                    leading-tight
                  ">
                    Booking Summary
                  </h2>

                  <p className="
                    text-[14px]
                    text-on-surface-variant
                    mt-1
                  ">
                    Here's the breakdown of your booking.
                  </p>

                </div>

              </div>

              <div className="
                bg-surface
                rounded-[20px]
                border
                border-outline-variant/10
                p-5
              ">

                {/* Stay Amount */}

                <div className="
                  flex
                  items-start
                  justify-between
                  gap-4
                  pb-4
                  border-b
                  border-outline-variant/20
                ">

                  <span className="
                    text-[15px]
                    text-on-surface
                  ">
                    {isNightStay
                      ? 'Night Stay'
                      : 'Day Stay'}{' '}
                    (₹{perPersonPrice} × {guestCount}{' '}
                    {guestCount === 1
                      ? 'guest'
                      : 'guests'})
                  </span>

                  <span className="
                    text-[16px]
                    font-semibold
                    text-on-surface
                    whitespace-nowrap
                  ">
                    ₹{totalStayAmount.toLocaleString('en-IN')}
                  </span>

                </div>

                {/* Total */}

                <div className="
                  flex
                  items-center
                  justify-between
                  gap-4
                  py-4
                ">

                  <span className="
                    text-[15px]
                    text-on-surface
                  ">
                    Total Stay Amount
                  </span>

                  <span className="
                    text-[16px]
                    font-semibold
                    text-on-surface
                  ">
                    ₹{totalStayAmount.toLocaleString('en-IN')}
                  </span>

                </div>

                {/* Advance */}

                <div className="
                  flex
                  items-center
                  justify-between
                  gap-4
                  bg-secondary-container/50
                  rounded-[16px]
                  px-4
                  py-3
                  mb-4
                ">

                  <span className="
                    text-[15px]
                    font-semibold
                    text-primary
                  ">
                    Advance Payment (Paid now)
                  </span>

                  <span className="
                    text-[16px]
                    font-semibold
                    text-primary
                    whitespace-nowrap
                  ">
                    ₹{ADVANCE_PER_SLOT}
                  </span>

                </div>

                {/* Remaining */}

                <div className="
                  flex
                  items-start
                  justify-between
                  gap-4
                ">

                  <div>

                    <p className="
                      text-[15px]
                      font-semibold
                      text-on-surface
                    ">
                      Remaining Amount
                    </p>

                    <p className="
                      text-[13px]
                      text-on-surface-variant
                      mt-1
                    ">
                      To be paid to host
                    </p>

                  </div>

                  <span className="
                    text-[16px]
                    font-semibold
                    text-on-surface
                  ">
                    ₹{remainingAmount.toLocaleString('en-IN')}
                  </span>

                </div>

              </div>

            </section>

            {/* ==================================================
                CONTACT INFORMATION
                ================================================== */}

            <section
              className="
                bg-surface
                rounded-[24px]
                shadow-card
                border
                border-outline-variant/10
                p-5
              "
            >

              <div className="
                flex
                items-start
                gap-3
                mb-4
              ">

                <span className="
                  flex
                  items-center
                  justify-center
                  h-10
                  w-10
                  rounded-full
                  bg-secondary-container
                  text-primary
                  flex-shrink-0
                ">
                  <span className="material-symbols-outlined">
                    call
                  </span>
                </span>

                <div>

                  <h2 className="
                    text-[20px]
                    font-semibold
                    text-on-surface
                  ">
                    Contact Information
                  </h2>

                  <p className="
                    text-[14px]
                    text-on-surface-variant
                    mt-1
                  ">
                    Required to complete your booking.
                  </p>

                </div>

              </div>

              <label className="
                block
                text-[11px]
                uppercase
                tracking-wide
                font-semibold
                text-on-surface-variant
                mb-2
              ">
                Phone Number
              </label>

              <div className="
                flex
                items-center
                gap-3
                bg-surface-container-low
                rounded-[16px]
                px-4
                py-3
              ">

                <span className="
                  material-symbols-outlined
                  text-primary
                  text-[20px]
                ">
                  call
                </span>

                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) =>
                    setContactPhone(e.target.value)
                  }
                  className="
                    bg-transparent
                    flex-1
                    min-w-0
                    outline-none
                    text-[15px]
                    text-on-surface
                  "
                  placeholder="+91 XXXXXXXXXX"
                />

              </div>

              {submitError && (
                <p className="
                  text-[13px]
                  text-error
                  mt-3
                ">
                  {submitError}
                </p>
              )}

            </section>

          </section>

        </div>

        {/* ======================================================
            DESKTOP
            ====================================================== */}

        <section
          className="
            hidden
            md:block
            max-w-container-max
            mx-auto
            px-gutter
            pt-8
            pb-section-padding
          "
        >

          <h1 className="
            font-display-lg-mobile
            text-display-lg-mobile
            md:text-headline-md
            md:font-headline-md
            text-primary
            mb-8
          ">
            Confirm your booking
          </h1>

          <div className="
            grid
            grid-cols-1
            lg:grid-cols-[1fr_360px]
            gap-8
          ">

            {/* ==================================================
                DESKTOP LEFT
                ================================================== */}

            <div>

              {/* Homestay */}

              <div className="
                bg-surface
                rounded-lg
                shadow-card
                p-4
                flex
                items-center
                gap-4
                mb-8
              ">

                <img
                  src={homestay.coverImage?.url}
                  alt={homestay.title}
                  className="
                    h-20
                    w-20
                    rounded-md
                    object-cover
                    flex-shrink-0
                  "
                />

                <div className="min-w-0">

                  {homestay.address && (
                    <p className="
                      flex
                      items-center
                      gap-1
                      font-label-sm
                      text-label-sm
                      text-on-surface-variant
                      uppercase
                      mb-1
                    ">
                      <span className="material-symbols-outlined text-[14px]">
                        location_on
                      </span>

                      {homestay.address}
                    </p>
                  )}

                  <p className="
                    font-headline-md
                    text-[18px]
                    font-semibold
                    text-on-surface
                    truncate
                  ">
                    {homestay.title}
                  </p>

                </div>

              </div>

              {/* Trip */}

              <hr className="
                border-outline-variant/30
                mb-8
              " />

              <h2 className="
                font-headline-md
                text-[20px]
                font-semibold
                text-primary
                mb-4
              ">
                Your trip
              </h2>

              <div className="
                flex
                flex-wrap
                gap-10
                mb-8
              ">

                <div>

                  <p className="
                    flex
                    items-center
                    gap-1
                    font-label-sm
                    text-label-sm
                    text-on-surface-variant
                    uppercase
                    mb-1
                  ">
                    <span className="material-symbols-outlined text-[16px]">
                      calendar_today
                    </span>

                    Dates
                  </p>

                  <p className="
                    font-body-md
                    text-body-md
                    text-on-surface
                  ">
                    {formatDate(date)}
                  </p>

                </div>

                <div>

                  <p className="
                    flex
                    items-center
                    gap-1
                    font-label-sm
                    text-label-sm
                    text-on-surface-variant
                    uppercase
                    mb-1
                  ">
                    <span className="material-symbols-outlined text-[16px]">
                      home
                    </span>

                    Stay Type
                  </p>

                  <p className="
                    font-body-md
                    text-body-md
                    text-on-surface
                  ">
                    {isNightStay
                      ? 'Night Stay'
                      : 'Day Stay'}
                  </p>

                </div>

              </div>

              {/* Guests */}

              <hr className="
                border-outline-variant/30
                mb-8
              " />

              <h2 className="
                font-headline-md
                text-[20px]
                font-semibold
                text-primary
                mb-4
              ">
                Number of Guests
              </h2>

              <div className="
                bg-surface
                rounded-md
                border
                border-outline-variant/30
                flex
                items-center
                justify-between
                px-6
                py-4
                mb-8
              ">

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface
                ">
                  Guests
                </span>

                <div className="
                  flex
                  items-center
                  gap-4
                ">

                  <button
                    type="button"
                    aria-label="Decrease guests"
                    onClick={decreaseGuests}
                    disabled={guestCount <= 1}
                    className="
                      h-9
                      w-9
                      rounded-full
                      border
                      border-outline-variant
                      flex
                      items-center
                      justify-center
                      text-on-surface
                      disabled:opacity-40
                    "
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      remove
                    </span>
                  </button>

                  <span className="
                    font-body-md
                    text-body-md
                    text-on-surface
                    font-semibold
                    w-4
                    text-center
                  ">
                    {guestCount}
                  </span>

                  <button
                    type="button"
                    aria-label="Increase guests"
                    onClick={increaseGuests}
                    disabled={
                      homestay.maxGuests
                        ? guestCount >= homestay.maxGuests
                        : false
                    }
                    className="
                      h-9
                      w-9
                      rounded-full
                      border
                      border-outline-variant
                      flex
                      items-center
                      justify-center
                      text-on-surface
                      disabled:opacity-40
                    "
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      add
                    </span>
                  </button>

                </div>

              </div>

              {/* Additional Charges */}

              {(homestay.kitchenCharge > 0 ||
                homestay.boatPickupCharge > 0) && (
                <>
                  <hr className="
                    border-outline-variant/30
                    mb-8
                  " />

                  <h2 className="
                    font-headline-md
                    text-[20px]
                    font-semibold
                    text-primary
                    mb-1
                  ">
                    Additional Charges{' '}
                    <span className="
                      font-body-md
                      text-body-md
                      font-normal
                      text-on-surface-variant
                    ">
                      (Optional — paid separately)
                    </span>
                  </h2>

                  <div className="
                    flex
                    flex-col
                    gap-3
                    mt-4
                    mb-8
                  ">

                    {homestay.kitchenCharge > 0 && (
                      <div className="
                        flex
                        items-center
                        justify-between
                        bg-surface-container-low
                        rounded-md
                        px-4
                        py-3
                      ">

                        <span className="
                          flex
                          items-center
                          gap-2
                          font-body-md
                          text-body-md
                          text-on-surface
                        ">
                          <span className="material-symbols-outlined text-[18px]">
                            kitchen
                          </span>

                          Kitchen Usage
                        </span>

                        <span className="
                          font-body-md
                          text-body-md
                          font-semibold
                          text-on-surface
                        ">
                          ₹{homestay.kitchenCharge}
                        </span>

                      </div>
                    )}

                    {homestay.boatPickupCharge > 0 && (
                      <div className="
                        flex
                        items-center
                        justify-between
                        bg-surface-container-low
                        rounded-md
                        px-4
                        py-3
                      ">

                        <span className="
                          flex
                          items-center
                          gap-2
                          font-body-md
                          text-body-md
                          text-on-surface
                        ">
                          <span className="material-symbols-outlined text-[18px]">
                            directions_boat
                          </span>

                          Boat Pickup &amp; Drop
                        </span>

                        <span className="
                          font-body-md
                          text-body-md
                          font-semibold
                          text-on-surface
                        ">
                          ₹{homestay.boatPickupCharge}
                        </span>

                      </div>
                    )}

                  </div>
                </>
              )}

              {/* Contact */}

              <hr className="
                border-outline-variant/30
                mb-8
              " />

              <h2 className="
                font-headline-md
                text-[20px]
                font-semibold
                text-primary
                mb-4
              ">
                Contact Info
              </h2>

              <div className="
                bg-surface
                rounded-md
                border
                border-outline-variant/30
                p-4
              ">

                <label className="
                  block
                  font-label-sm
                  text-label-sm
                  text-on-surface-variant
                  uppercase
                  mb-2
                ">
                  Phone Number
                </label>

                <div className="
                  flex
                  items-center
                  gap-2
                  bg-surface-container-low
                  rounded-md
                  px-4
                  py-3
                ">

                  <span className="
                    material-symbols-outlined
                    text-outline
                    text-[18px]
                  ">
                    call
                  </span>

                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) =>
                      setContactPhone(e.target.value)
                    }
                    className="
                      bg-transparent
                      flex-1
                      outline-none
                      font-body-md
                      text-body-md
                      text-on-surface
                    "
                    placeholder="+91 XXXXXXXXXX"
                  />

                </div>

                {submitError && (
                  <p className="
                    font-body-md
                    text-body-md
                    text-error
                    mt-3
                  ">
                    {submitError}
                  </p>
                )}

              </div>

            </div>

            {/* ==================================================
                DESKTOP BOOKING SUMMARY
                ================================================== */}

            <aside className="
              lg:sticky
              lg:top-24
              h-fit
              bg-surface
              rounded-lg
              shadow-card
              p-6
            ">

              <h2 className="
                font-headline-md
                text-[20px]
                font-semibold
                text-on-surface
                mb-4
              ">
                Booking Summary
              </h2>

              <div className="
                flex
                justify-between
                items-center
                mb-4
              ">

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface-variant
                ">
                  {isNightStay
                    ? 'Night Stay'
                    : 'Day Stay'}{' '}
                  (₹{perPersonPrice} × {guestCount}{' '}
                  {guestCount > 1 ? 'guests' : 'guest'})
                </span>

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface
                  font-semibold
                ">
                  ₹{totalStayAmount.toLocaleString('en-IN')}
                </span>

              </div>

              <hr className="
                border-outline-variant/30
                mb-4
              " />

              <div className="
                flex
                justify-between
                items-center
                mb-4
              ">

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface-variant
                ">
                  Total Stay Amount
                </span>

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface
                  font-semibold
                ">
                  ₹{totalStayAmount.toLocaleString('en-IN')}
                </span>

              </div>

              <div className="
                flex
                justify-between
                items-center
                bg-secondary-container/40
                rounded-md
                px-4
                py-3
                mb-4
              ">

                <span className="
                  font-body-md
                  text-body-md
                  text-primary
                  font-semibold
                ">
                  Advance Payment (Paid now)
                </span>

                <span className="
                  font-body-md
                  text-body-md
                  text-primary
                  font-semibold
                ">
                  ₹{ADVANCE_PER_SLOT}
                </span>

              </div>

              <div className="
                flex
                justify-between
                items-center
                mb-1
              ">

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface
                  font-semibold
                ">
                  Remaining Amount
                </span>

                <span className="
                  font-body-md
                  text-body-md
                  text-on-surface
                  font-semibold
                ">
                  ₹{remainingAmount.toLocaleString('en-IN')}
                </span>

              </div>

              <p className="
                font-label-sm
                text-label-sm
                text-on-surface-variant
                text-right
                mb-6
              ">
                To be paid to host
              </p>

              {submitError && (
                <p className="
                  font-body-md
                  text-body-md
                  text-error
                  mb-4
                ">
                  {submitError}
                </p>
              )}

              <button
                type="button"
                onClick={handlePay}
                disabled={submitting}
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
                  flex
                  items-center
                  justify-center
                  gap-2
                  hover:bg-primary/90
                  transition-colors
                  disabled:opacity-50
                "
              >

                {submitting
                  ? 'Redirecting to payment…'
                  : `Pay ₹${ADVANCE_PER_SLOT} Advance`}

                {!submitting && (
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                )}

              </button>

              <p className="
                text-center
                font-label-sm
                text-label-sm
                text-on-surface-variant
                mt-3
              ">
                Secure payment via PayU. ₹
                {ADVANCE_PER_SLOT} advance is required
                to confirm your booking.
              </p>

            </aside>

          </div>

        </section>

      </main>

      {/* ========================================================
          MOBILE FIXED PAYMENT BAR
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
          px-3
          pt-3
          pb-[calc(12px+env(safe-area-inset-bottom))]
        "
      >

        <div className="
          flex
          items-center
          gap-2
        ">

          {/* ==================================================
              GUEST ICON + NUMBER ONLY
              ================================================== */}

          <div className="
            flex
            items-center
            justify-center
            gap-2
            min-w-[58px]
            flex-1
          ">

            <span className="
              flex
              items-center
              justify-center
              h-10
              w-10
              rounded-full
              bg-secondary-container
              text-primary
              flex-shrink-0
            ">
              <span className="material-symbols-outlined text-[20px]">
                group
              </span>
            </span>

            <span className="
              text-[16px]
              font-semibold
              text-on-surface
            ">
              {guestCount}
            </span>

          </div>

          {/* ==================================================
              MINUS
              ================================================== */}

          <button
            type="button"
            aria-label="Decrease guests"
            disabled={guestCount <= 1}
            onClick={decreaseGuests}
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
              disabled:opacity-40
            "
          >
            <span className="material-symbols-outlined text-[20px]">
              remove
            </span>
          </button>

          {/* ==================================================
              PLUS
              ================================================== */}

          <button
            type="button"
            aria-label="Increase guests"
            disabled={
              homestay.maxGuests
                ? guestCount >= homestay.maxGuests
                : false
            }
            onClick={increaseGuests}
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
              disabled:opacity-40
            "
          >
            <span className="material-symbols-outlined text-[20px]">
              add
            </span>
          </button>

          {/* ==================================================
              DIVIDER
              ================================================== */}

          <div className="
            h-10
            w-px
            bg-outline-variant/30
            flex-shrink-0
            mx-1
          " />

          {/* ==================================================
              PAY BUTTON
              ================================================== */}

          <button
            type="button"
            onClick={handlePay}
            disabled={submitting}
            className="
              flex-shrink-0
              bg-primary
              text-on-primary
              rounded-full
              px-4
              py-3.5
              font-semibold
              text-[13px]
              flex
              items-center
              justify-center
              gap-1.5
              whitespace-nowrap
              disabled:opacity-50
            "
          >

            {submitting
              ? 'Processing…'
              : `Pay ₹${ADVANCE_PER_SLOT} Advance`}

            {!submitting && (
              <span className="material-symbols-outlined text-[18px]">
                arrow_forward
              </span>
            )}

          </button>

        </div>

      </div>

      {/* ========================================================
          DESKTOP FOOTER
          ======================================================== */}

      <div className="hidden md:block">
        <Footer />
      </div>

      {/* ========================================================
          MOBILE BOTTOM NAV
          ========================================================

          Not shown here because the confirmation page uses
          the fixed payment bar instead.
      */}
      <div className="hidden md:block">
        <BottomNav />
      </div>

    </div>
  );
}