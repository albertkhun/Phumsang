import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import { EmptyState } from '../components/common/PageBits';
import BottomNav from '../components/layout/BottomNav';

import { getHomestayById } from '../api/homestayApi';
import { initiateBooking, validateCoupon } from '../api/bookingApi';
import { getPublicConfig } from '../api/configApi';
import { useAuth } from '../context/AuthContext';
import { formatPhone, isValidLocalPhone, sanitizeLocalPhone, toApiPhone } from '../utils/phone';
import { priceFor, chargeText, hostName } from '../utils/homestay';
import { formatTime, stayWindow } from '../utils/stayTimes';
import { DiscountMeta } from '../components/common/OfferBadge';
import { cldUrl } from '../utils/image';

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
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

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

  // Only collected when booking without an account. Logged-in users book
  // with the name and phone number on their profile.
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  const [config, setConfig] = useState(null);
  useEffect(() => {
    getPublicConfig()
      .then((res) => setConfig(res.data))
      .catch(() => {});
  }, []);

  // Coupon
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  // PayU
  const payuFormRef = useRef(null);
  const [payuData, setPayuData] = useState(null);

  /* ============================================================
     LOAD HOMESTAY
     ============================================================ */

  useEffect(() => {
    if (!homestayId || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      setError(homestayId ? 'Choose a date on the homestay page first.' : 'Missing homestay selection.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    getHomestayById(homestayId)
      .then((res) => {
        if (!cancelled) {
          setHomestay(res.data);
          // The default of 4 may be more than this homestay takes.
          const max = res.data.maxGuests;
          if (max) setGuestCount((count) => Math.min(count, max));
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
  }, [homestayId, date]);

  /* ============================================================
     PAYU AUTO SUBMIT
     ============================================================ */

  useEffect(() => {
    if (payuData && payuFormRef.current) {
      payuFormRef.current.submit();
    }
  }, [payuData]);

  // Coming back from PayU with the browser's Back button can restore this
  // page exactly as it was left: make Pay usable again.
  useEffect(() => {
    const onPageShow = (e) => {
      if (!e.persisted) return;
      setPayuData(null);
      setSubmitting(false);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  /* ============================================================
     CALCULATIONS
     ============================================================ */

  // Per-person price for this date and stay type, owner discounts included
  // (the server charges the same amount).
  const priceInfo = homestay ? priceFor(homestay, date, type === 'night' ? 'night' : 'day') : null;
  const perPersonPrice = priceInfo ? priceInfo.price : 0;

  const totalStayAmount = perPersonPrice * guestCount;

  // Advance per slot comes from Admin → Platform Settings.
  const ADVANCE_PER_SLOT = Number(config?.advancePerSlot) || 500;

  // Coupons come off the balance paid at the homestay, never the advance.
  const discountAmount = coupon ? coupon.discountAmount : 0;

  const remainingAmount = Math.max(
    totalStayAmount - discountAmount - ADVANCE_PER_SLOT,
    0
  );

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

  const couponRequest = (code) => ({
    couponCode: code,
    homestayId,
    slots: [{ date, period: type }],
    guestCount,
    ...(!isAuthenticated && isValidLocalPhone(guestPhone)
      ? { contactPhone: toApiPhone(guestPhone) }
      : {}),
  });

  // The code applied or being checked, and which check is the latest: a reply
  // for an earlier guest count or a removed coupon is ignored.
  const activeCodeRef = useRef('');
  const couponCheckRef = useRef(0);

  const applyCoupon = async (codeArg) => {
    const code = String(codeArg ?? couponInput).trim().toUpperCase();
    if (!code) {
      setCouponError('Enter a coupon code.');
      return;
    }
    activeCodeRef.current = code;
    couponCheckRef.current += 1;
    const check = couponCheckRef.current;
    const isLatest = () => check === couponCheckRef.current;
    setCouponBusy(true);
    setCouponError('');
    try {
      const res = await validateCoupon(couponRequest(code));
      if (!isLatest()) return;
      setCoupon(res.data);
      setCouponInput(res.data.couponCode);
    } catch (err) {
      if (!isLatest()) return;
      activeCodeRef.current = '';
      setCoupon(null);
      setCouponError(err.message || 'This coupon cannot be used.');
    } finally {
      if (isLatest()) setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    activeCodeRef.current = '';
    couponCheckRef.current += 1;
    setCouponBusy(false);
    setCoupon(null);
    setCouponError('');
  };

  // Guest count changes the total, so re-check an applied coupon.
  useEffect(() => {
    if (activeCodeRef.current) applyCoupon(activeCodeRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guestCount]);

  const couponProps = {
    coupon,
    couponInput,
    setCouponInput,
    onApply: () => applyCoupon(),
    onRemove: removeCoupon,
    busy: couponBusy,
    error: couponError,
  };

  const handlePay = async () => {
    // The advance shown on the button comes from Platform Settings; never let
    // the guest pay against the fallback figure if those failed to load.
    if (!config) {
      setSubmitError("We couldn't load the current advance amount. Please refresh the page and try again.");
      return;
    }
    if (!isAuthenticated) {
      if (!guestName.trim()) {
        setSubmitError('Please enter your name.');
        return;
      }
      if (!isValidLocalPhone(guestPhone)) {
        setSubmitError('Enter a valid 10-digit mobile number.');
        return;
      }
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
        ...(coupon ? { couponCode: coupon.couponCode } : {}),
        ...(isAuthenticated
          ? {}
          : { guestName: guestName.trim(), contactPhone: toApiPhone(guestPhone) }),
      });

      const {
        payuParams,
        payuEndpoint,
      } = initRes.data;

      // Lets "Try again" on the failure page bring the guest back here.
      try {
        sessionStorage.setItem('phx:lastCheckout', `${location.pathname}${location.search}`);
      } catch {
        /* storage unavailable (private mode) — failure page falls back to home */
      }

      setPayuData({
        params: payuParams,
        endpoint: payuEndpoint,
      });
    } catch (err) {
      if (err.statusCode === 401) {
        // Stale session: switch to guest checkout instead of failing silently.
        logout();
        setSubmitError('Your session has expired. Log in again, or enter your name and phone number to continue as a guest.');
      } else {
        setSubmitError(
          err.message ||
            'Something went wrong. Please try again.'
        );
      }

      setSubmitting(false);
    }
  };

  const contactProps = {
    user: isAuthenticated ? user : null,
    guestName,
    setGuestName,
    guestPhone,
    setGuestPhone,
    error: submitError,
    loginState: { from: location },
  };

  /* ============================================================
     SHARED PIECES
     ============================================================ */

  const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');

  // Compact top bar used on mobile for the whole checkout (no bottom nav).
  const mobileBar = (
    <div className="sticky top-0 z-40 flex h-[60px] flex-shrink-0 items-center justify-between border-b border-outline-variant/70 bg-background/90 px-3 backdrop-blur-xl md:hidden">
      <button
        type="button"
        onClick={() => navigate(-1)}
        aria-label="Go back"
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-on-surface hover:bg-surface-container-low"
      >
        <span className="material-symbols-outlined text-[24px]">arrow_back</span>
      </button>
      <span className="text-[18px] font-bold text-on-surface">Checkout</span>
      <span className="h-10 w-10 flex-shrink-0" aria-hidden="true" />
    </div>
  );

  const shell = (children) => (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="hidden md:block">
        <Header />
      </div>
      {mobileBar}
      {children}
      <div className="hidden md:block">
        <Footer />
      </div>
    </div>
  );

  /* ============================================================
     LOADING
     ============================================================ */

  if (loading) {
    return shell(
      <main className="mx-auto w-full max-w-container-max flex-grow px-margin-mobile py-8 md:px-gutter md:pt-[120px]">
        <div className="animate-pulse space-y-4">
          <div className="h-3 w-32 rounded bg-surface-container" />
          <div className="h-10 w-2/3 rounded bg-surface-container" />
          <div className="h-32 rounded-lg bg-surface-container" />
          <div className="h-48 rounded-lg bg-surface-container" />
          <span className="sr-only">Loading…</span>
        </div>
      </main>
    );
  }

  /* ============================================================
     ERROR
     ============================================================ */

  if (error || !homestay) {
    return shell(
      <main className="flex flex-grow items-center justify-center px-margin-mobile py-16 md:pt-[120px]">
        <EmptyState
          tone="error"
          icon="error"
          title="We couldn't start this booking"
          text={error || 'Homestay not found.'}
          actionLabel="Back to homestays"
          actionTo="/explore"
        />
      </main>
    );
  }

  const stayLabel = isNightStay ? 'Night Stay' : 'Day Stay';
  const maxReached = homestay.maxGuests ? guestCount >= homestay.maxGuests : false;

  const StepHead = ({ n, title, text }) => (
    <div className="mb-5 flex items-start gap-4">
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-bright text-[15px] text-tertiary font-bold">
        {n}
      </span>
      <div>
        <h2 className="font-headline-md text-[22px] font-bold leading-tight text-on-surface md:text-[24px]">{title}</h2>
        {text && <p className="mt-1 font-body-md text-[14px] text-on-surface-variant">{text}</p>}
      </div>
    </div>
  );

  const guestStepper = (
    <div className="flex items-center justify-between rounded-md border border-outline-variant bg-surface-bright px-5 py-3.5">
      <div>
        <p className="font-body-md text-[15px] font-semibold text-on-surface">Guests</p>
        {homestay.maxGuests && <p className="font-body-md text-[12px] text-on-surface-variant">Up to {homestay.maxGuests} allowed</p>}
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Decrease guests"
          disabled={guestCount <= 1}
          onClick={decreaseGuests}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant text-on-surface transition-colors hover:border-on-surface/40 disabled:opacity-35"
        >
          <span className="material-symbols-outlined text-[20px]">remove</span>
        </button>
        <span className="w-6 text-center text-[24px] font-display font-bold text-on-surface" aria-live="polite">
          {guestCount}
        </span>
        <button
          type="button"
          aria-label="Increase guests"
          disabled={maxReached}
          onClick={increaseGuests}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-btn bg-btn text-on-primary transition-colors hover:bg-brand disabled:opacity-35"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
        </button>
      </div>
    </div>
  );

  const stay = stayWindow(homestay.stayTimes, date, type);
  const tripFacts = (
    <div className="grid grid-cols-2 gap-3">
      {[
        { icon: 'calendar_today', label: 'Date', value: formatDate(date) },
        { icon: isNightStay ? 'dark_mode' : 'light_mode', label: 'Stay type', value: stayLabel },
        ...(stay
          ? [
              { icon: 'login', label: 'Check-in', value: formatTime(stay.checkInTime), note: formatDate(stay.checkInDate) },
              { icon: 'logout', label: 'Check-out', value: formatTime(stay.checkOutTime), note: formatDate(stay.checkOutDate) },
            ]
          : []),
      ].map((f) => (
        <div key={f.label} className="rounded-md border border-outline-variant/70 bg-surface-bright p-4">
          <p className="mb-1.5 flex items-center gap-1.5 font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px] text-tertiary">{f.icon}</span>
            {f.label}
          </p>
          <p className="font-body-md text-[15px] font-semibold leading-snug text-on-surface">{f.value}</p>
          {f.note && <p className="mt-0.5 font-body-md text-[12px] text-on-surface-variant">{f.note}</p>}
        </div>
      ))}
    </div>
  );

  // Kitchen use charge for the booked date, owner / Phumsang offers included
  // (the server stores the same price on the booking).
  const kitchenPrice = priceFor(homestay, date, 'kitchen');
  const extras = (homestay.kitchenCharge > 0 || homestay.boatPickupCharge > 0) && (
    <div className="rounded-md bg-surface-container-low p-4">
      <p className="font-body-md text-[14px] font-semibold text-on-surface">Optional extras</p>
      <p className="mb-3 font-body-md text-[12px] text-on-surface-variant">Paid separately at the homestay.</p>
      <dl className="space-y-2 font-body-md text-[14px]">
        {homestay.kitchenCharge > 0 && (
          <div className="flex items-center justify-between">
            <dt className="flex items-center gap-2 text-on-surface-variant">
              <span className="material-symbols-outlined text-[18px]">kitchen</span>
              Kitchen usage
            </dt>
            <dd className="text-right">
              <span className="font-semibold text-on-surface">{chargeText(kitchenPrice.price)}</span>
              {kitchenPrice.discounted && (
                <DiscountMeta originalPrice={kitchenPrice.originalPrice} percentOff={kitchenPrice.percentOff} className="mt-0.5 justify-end" />
              )}
            </dd>
          </div>
        )}
        {homestay.boatPickupCharge > 0 && (
          <div className="flex items-center justify-between">
            <dt className="flex items-center gap-2 text-on-surface-variant">
              <span className="material-symbols-outlined text-[18px]">directions_boat</span>
              Boat pickup &amp; drop
            </dt>
            <dd className="font-semibold text-on-surface">₹{inr(homestay.boatPickupCharge)}</dd>
          </div>
        )}
      </dl>
    </div>
  );

  // Receipt-style price breakdown (shared by mobile + desktop).
  const receipt = (variant) => (
    <div className="font-body-md text-[14px]">
      <div className="flex items-start justify-between gap-4 pb-3">
        <span className="text-on-surface-variant">
          {stayLabel} · ₹{inr(perPersonPrice)} × {guestCount} {guestCount === 1 ? 'guest' : 'guests'}
          {priceInfo?.discounted && (
            <DiscountMeta originalPrice={priceInfo.originalPrice} percentOff={priceInfo.percentOff} className="mt-1" />
          )}
        </span>
        <span className="whitespace-nowrap font-semibold text-on-surface">₹{inr(totalStayAmount)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-dashed border-outline-variant py-3">
        <span className="text-on-surface">Total stay amount</span>
        <span className="text-[20px] font-display font-bold text-on-surface">₹{inr(totalStayAmount)}</span>
      </div>

      <div className="pb-1 pt-2">
        <CouponBox variant={variant} {...couponProps} />
      </div>

      <div className="mb-3 flex items-center justify-between gap-4 rounded-md bg-primary px-4 py-3.5 text-on-primary">
        <span>
          <span className="block font-semibold">Advance due now</span>
          <span className="block text-[12px] text-on-primary/70">Secure online payment</span>
        </span>
        <span className="whitespace-nowrap text-[24px] font-display font-bold">₹{inr(ADVANCE_PER_SLOT)}</span>
      </div>

      <div className="flex items-start justify-between gap-4 px-1">
        <span>
          <span className="block font-semibold text-on-surface">Remaining amount</span>
          <span className="block text-[12px] text-on-surface-variant">Paid to your host at the homestay</span>
        </span>
        <span className="whitespace-nowrap font-semibold text-on-surface">₹{inr(remainingAmount)}</span>
      </div>
    </div>
  );

  const agreeNote = (
    <p className="mt-3 text-center font-body-md text-[12px] leading-relaxed text-on-surface-variant">
      By paying, you agree to our{' '}
      <Link to="/terms" className="underline hover:text-primary">Terms of Service</Link>, including the{' '}
      <Link to="/terms#cancellations" className="underline hover:text-primary">cancellation policy</Link>, and our{' '}
      <Link to="/privacy" className="underline hover:text-primary">Privacy Policy</Link>.
    </p>
  );

  const stayCard = (
    <div className="flex items-center gap-4">
      <img src={cldUrl(homestay.coverImage?.url, 200)} alt={homestay.title} className="h-20 w-20 flex-shrink-0 rounded-md object-cover md:h-24 md:w-24" />
      <div className="min-w-0">
        <p className="mb-1 font-label-sm text-[10px] uppercase tracking-[0.16em] text-tertiary">Your stay</p>
        <p className="truncate font-headline-md text-[20px] font-bold leading-tight text-on-surface">{homestay.title}</p>
        {homestay.address && (
          <p className="mt-1 flex items-center gap-1 truncate font-body-md text-[13px] text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px]">location_on</span>
            <span className="truncate">{homestay.address}</span>
          </p>
        )}
        {hostName(homestay) && (
          <p className="mt-0.5 truncate font-body-md text-[13px] text-on-surface-variant">Hosted by {hostName(homestay)}</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <div className="hidden md:block">
        <Header />
      </div>
      {mobileBar}

      {/* ========================================================
          PAYU FORM
          ======================================================== */}

      {payuData && (
        <form ref={payuFormRef} method="POST" action={payuData.endpoint} style={{ display: 'none' }} aria-hidden="true">
          {Object.entries(payuData.params).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value ?? ''} />
          ))}
        </form>
      )}

      <main className="flex-grow">
        {/* ======================================================
            MOBILE
            ====================================================== */}

        <div className="md:hidden">
          <section className={`px-margin-mobile pt-6 ${submitError ? 'pb-44' : 'pb-bottom-bar'}`}>
            <p className="eyebrow mb-3">Almost there</p>
            <h1 className="mb-2 font-display-lg-mobile text-[32px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface">
              Confirm your <em className="text-primary not-italic">booking</em>
            </h1>
            <p className="mb-6 font-body-md text-[15px] leading-relaxed text-on-surface-variant">
              Review your details and complete the payment to confirm your stay.
            </p>

            <div className="card mb-8 p-3">{stayCard}</div>

            <section className="mb-8">
              <StepHead
                n="1"
                title={isAuthenticated ? 'Your details' : 'Contact information'}
                text={isAuthenticated ? 'From your phumsang.in account.' : 'Required to complete your booking.'}
              />
              <div className="card p-5">
                <ContactDetails variant="mobile" {...contactProps} />
              </div>
            </section>

            <section className="mb-8">
              <StepHead n="2" title="Your trip" />
              {tripFacts}
            </section>

            <section className="mb-8">
              <StepHead n="3" title="Who's coming" text="Select the number of guests for your stay." />
              {guestStepper}
              {extras && <div className="mt-3">{extras}</div>}
            </section>

            <section>
              <StepHead n="4" title="Price breakdown" />
              <div className="card p-5">{receipt('mobile')}</div>
              {agreeNote}
            </section>
          </section>
        </div>

        {/* ======================================================
            DESKTOP
            ====================================================== */}

        <section className="mx-auto hidden max-w-container-max px-gutter pb-section-padding pt-[120px] md:block">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-8 flex w-fit items-center gap-1.5 font-body-md text-[14px] font-medium text-on-surface-variant transition-colors hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Back to homestay
          </button>
          <p className="eyebrow mb-4">Almost there</p>
          <h1 className="mb-12 font-display-lg text-[48px] font-bold leading-[1.05] tracking-[-0.025em] text-on-surface">
            Confirm your <em className="text-primary not-italic">booking</em>
          </h1>

          <div className="grid grid-cols-1 gap-14 lg:grid-cols-[1fr_420px]">
            {/* LEFT: steps */}
            <div className="space-y-12">
              <section>
                <StepHead
                  n="1"
                  title={isAuthenticated ? 'Your details' : 'Contact information'}
                  text={isAuthenticated ? 'From your phumsang.in account.' : 'Required to complete your booking.'}
                />
                <div className="card p-6">
                  <ContactDetails variant="desktop" {...contactProps} />
                </div>
              </section>

              <section className="border-t border-outline-variant pt-12">
                <StepHead n="2" title="Your trip" text="Here are your selected details." />
                {tripFacts}
              </section>

              <section className="border-t border-outline-variant pt-12">
                <StepHead n="3" title="Who's coming" text="Select the number of guests for your stay." />
                {guestStepper}
                {extras && <div className="mt-4">{extras}</div>}
              </section>
            </div>

            {/* RIGHT: receipt */}
            <aside className="h-fit lg:sticky lg:top-24">
              <div className="card overflow-hidden">
                <div className="border-b border-outline-variant/70 bg-surface-container-low/60 p-5">{stayCard}</div>
                <div className="p-6">
                  <h2 className="mb-4 font-headline-md text-[20px] font-display font-bold text-on-surface">Booking summary</h2>
                  {receipt('desktop')}

                  {submitError && (
                    <p className="mt-5 rounded-md bg-error-container px-4 py-3 font-body-md text-[14px] text-on-error-container">{submitError}</p>
                  )}

                  <button type="button" onClick={handlePay} disabled={submitting} className="btn-accent mt-6 w-full py-4 text-[16px]">
                    {submitting ? 'Redirecting to payment…' : `Pay ₹${inr(ADVANCE_PER_SLOT)} Advance`}
                    {!submitting && <span className="material-symbols-outlined text-[18px]">lock</span>}
                  </button>

                  <p className="mt-3 text-center font-body-md text-[12px] leading-relaxed text-on-surface-variant">
                    Secure payment via PayU. ₹{inr(ADVANCE_PER_SLOT)} advance is required to confirm your booking.
                  </p>
                  {agreeNote}
                </div>
              </div>
            </aside>
          </div>
        </section>
      </main>

      {/* ========================================================
          MOBILE FIXED PAYMENT BAR
          ======================================================== */}

      <div className="fixed inset-x-0 bottom-0 z-50 px-3 md:hidden" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
        <div className="rounded-[22px] border border-outline-variant/70 bg-surface-bright/95 p-2 shadow-pill backdrop-blur-xl">
          {submitError && <p className="px-3 pb-2 pt-1 font-body-md text-[12px] text-error">{submitError}</p>}
          <div className="flex items-center gap-2">
            <div className="flex flex-1 items-center gap-1.5 pl-1">
              <button
                type="button"
                aria-label="Decrease guests"
                disabled={guestCount <= 1}
                onClick={decreaseGuests}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-outline-variant text-on-surface disabled:opacity-35"
              >
                <span className="material-symbols-outlined text-[18px]">remove</span>
              </button>
              <span className="flex min-w-[42px] items-center justify-center gap-0.5 font-body-md text-[15px] font-semibold text-on-surface">
                <span className="material-symbols-outlined text-[17px] text-on-surface-variant">group</span>
                {guestCount}
              </span>
              <button
                type="button"
                aria-label="Increase guests"
                disabled={maxReached}
                onClick={increaseGuests}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-outline-variant text-on-surface disabled:opacity-35"
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePay}
              disabled={submitting}
              className="flex flex-shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-btn px-4 py-3.5 font-body-md text-[14px] font-semibold text-on-tertiary transition-colors hover:bg-brand disabled:opacity-50"
            >
              {submitting ? 'Processing…' : `Pay ₹${inr(ADVANCE_PER_SLOT)} Advance`}
              {!submitting && <span className="material-symbols-outlined text-[17px]">lock</span>}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          DESKTOP FOOTER
          ======================================================== */}

      <div className="hidden md:block">
        <Footer />
      </div>

      {/* Mobile uses the fixed payment bar instead of the bottom nav. */}
      <div className="hidden md:block">
        <BottomNav />
      </div>
    </div>
  );
}

/* ==============================================================
   CONTACT DETAILS
   Logged in → read-only summary of the profile used for the booking.
   Guest     → name + phone inputs (no account needed).
   ============================================================== */

function ContactDetails({ variant, user, guestName, setGuestName, guestPhone, setGuestPhone, error, loginState }) {
  const label = 'mb-2 block font-body-md text-[13px] font-medium text-on-surface';
  const box =
    'flex items-center gap-2.5 rounded-md border border-outline-variant bg-surface-bright px-4 py-3 transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10';
  const input = 'min-w-0 flex-1 bg-transparent font-body-md text-[15px] text-on-surface outline-none focus-visible:ring-0 focus-visible:ring-offset-0';
  const note = 'mt-4 font-body-md text-[13px] text-on-surface-variant';
  const errorEl = error && (
    <p className="mt-4 rounded-md bg-error-container px-3 py-2 font-body-md text-[13px] text-on-error-container">{error}</p>
  );

  if (user) {
    return (
      <>
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[18px] text-on-primary font-bold">
            {(user.fullName || 'P').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 font-body-md">
            <p className="font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">Booking as</p>
            <p className="mt-1 truncate text-[16px] font-semibold text-on-surface">{user.fullName || 'Your account'}</p>
            <p className="text-[14px] text-on-surface-variant">{formatPhone(user.phone)}</p>
            {user.email && <p className="truncate text-[13px] text-on-surface-variant">{user.email}</p>}
          </div>
          <span className="material-symbols-outlined text-[22px] text-secondary">verified_user</span>
        </div>
        <p className={note}>
          The host will contact you on this number.{' '}
          <Link to="/profile" className="text-primary font-semibold hover:underline">
            Update profile
          </Link>
        </p>
        {errorEl}
      </>
    );
  }

  return (
    <>
      <label className={label} htmlFor={`guest-name-${variant}`}>
        Full Name
      </label>
      <div className={box}>
        <span className="material-symbols-outlined text-[20px] text-outline">person</span>
        <input
          id={`guest-name-${variant}`}
          type="text"
          autoComplete="name"
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          className={input}
          placeholder="Your full name"
        />
      </div>

      <label className={`${label} mt-4`} htmlFor={`guest-phone-${variant}`}>
        Phone Number
      </label>
      <div className={box}>
        <span className="material-symbols-outlined text-[20px] text-outline">call</span>
        <span className="border-r border-outline-variant pr-2.5 font-body-md text-[15px] font-medium text-on-surface-variant">+91</span>
        <input
          id={`guest-phone-${variant}`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={guestPhone}
          onChange={(e) => setGuestPhone(sanitizeLocalPhone(e.target.value))}
          className={input}
          placeholder="98765 43210"
        />
      </div>

      <p className={note}>
        No account needed.{' '}
        <Link to="/login" state={loginState} className="text-primary font-semibold hover:underline">
          Log in
        </Link>{' '}
        to book with your saved details.
      </p>
      {errorEl}
    </>
  );
}

/* ==============================================================
   COUPON
   The discount comes off the balance paid at the homestay; the
   online advance stays the same.
   ============================================================== */

function CouponBox({ variant, coupon, couponInput, setCouponInput, onApply, onRemove, busy, error }) {
  const text = 'font-body-md text-[14px]';

  if (coupon) {
    return (
      <div className={`mb-4 rounded-md border border-dashed border-secondary/50 bg-secondary-container/60 px-4 py-3 ${text}`}>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-mono font-semibold tracking-wider text-on-secondary-container">
            <span className="material-symbols-outlined text-[18px]">sell</span>
            {coupon.couponCode}
          </span>
          <span className="whitespace-nowrap font-semibold text-on-secondary-container">
            −₹{Number(coupon.discountAmount).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-[12px] text-on-surface-variant">
            {coupon.description || 'Coupon applied'} · taken off the amount paid at the homestay
          </span>
          <button type="button" onClick={onRemove} className="text-[12px] font-semibold text-on-surface underline underline-offset-2">
            Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4">
      <label className="mb-2 block font-body-md text-[13px] font-medium text-on-surface" htmlFor={`coupon-${variant}`}>
        Discount coupon
      </label>
      <div className="flex gap-2">
        <input
          id={`coupon-${variant}`}
          type="text"
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onApply();
            }
          }}
          placeholder="Enter code"
          autoComplete="off"
          className={`min-w-0 flex-1 rounded-md border border-dashed border-outline bg-surface-bright px-4 py-2.5 font-mono uppercase tracking-wider text-on-surface outline-none placeholder:font-body-md placeholder:normal-case placeholder:tracking-normal focus:border-solid focus:border-primary focus:ring-4 focus:ring-primary/10 ${text}`}
        />
        <button
          type="button"
          onClick={onApply}
          disabled={busy}
          className="rounded-full bg-on-surface px-5 py-2 font-body-md text-[14px] font-semibold text-background transition hover:bg-on-surface/85 disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && <p className="mt-2 text-[13px] text-error">{error}</p>}
    </div>
  );
}