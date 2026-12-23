import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { getBookingById } from '../api/bookingApi';
import { useAuth } from '../context/AuthContext';
import { formatPhone } from '../utils/phone';
import Logo from '../components/common/Logo';
import { EmptyState } from '../components/common/PageBits';
import { cldUrl } from '../utils/image';
import { bookingKitchen, chargeText } from '../utils/homestay';

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function BookingSuccess() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  // Added by the backend to the post-payment redirect; lets guests who booked
  // without an account open this page.
  const [searchParams] = useSearchParams();
  const access = searchParams.get('access');
  const { isAuthenticated } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // QR of this page's own link (with its access key), for the host to scan
  // at check-in. Hidden when the page was opened without the key.
  const [qr, setQr] = useState('');

  useEffect(() => {
    let cancelled = false;
    getBookingById(bookingId, access)
      .then((res) => {
        if (!cancelled) setBooking(res.data);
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
  }, [bookingId, access]);

  useEffect(() => {
    if (!booking || !access) return undefined;
    let cancelled = false;
    const url = `${window.location.origin}/booking/success/${encodeURIComponent(booking.bookingId)}?access=${encodeURIComponent(access)}`;
    QRCode.toDataURL(url, { width: 512, margin: 1, color: { dark: '#D71A27', light: '#ffffff' } })
      .then((data) => !cancelled && setQr(data))
      .catch(() => !cancelled && setQr(''));
    return () => {
      cancelled = true;
    };
  }, [booking, access]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-margin-mobile">
        <div className="flex flex-col items-center gap-4 text-center">
          <Logo size="lg" className="animate-pulse" />
          <p className="text-[20px] text-on-surface-variant font-bold">Loading your booking…</p>
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-margin-mobile">
        <EmptyState tone="error" icon="receipt_long" title="Booking not found" text={error || 'Booking not found.'} actionLabel="Back to home" actionTo="/" />
      </div>
    );
  }

  // Total is fixed on the booking when it's made (per-person price × guests);
  // fall back to computing it for bookings created before that field existed.
  const period = booking.slots[0]?.period;
  const perPersonPrice = period === 'night' ? booking.homestay?.nightPrice : booking.homestay?.dayPrice;
  const stayAmount = booking.totalAmount ?? (perPersonPrice || 0) * booking.guestCount;
  const discount = booking.discountAmount || 0;
  const remaining = Math.max(stayAmount - discount - booking.advanceAmount, 0);
  // Booked without an account: there's no "My Bookings" page to send them to.
  const canOpenMyBookings = isAuthenticated && !booking.isGuestBooking;

  const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');
  const Row = ({ label, children }) => (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="text-right font-semibold text-on-surface">{children}</dd>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface antialiased">
      {/* Photo band */}
      <div className="relative h-[220px] overflow-hidden md:h-[280px]">
        <img src={cldUrl(booking.homestay?.coverImage?.url, 800) || '/loktak-lake-hero.webp'} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#111827]/40 via-[#111827]/30 to-background" />
        <div className="absolute left-1/2 top-6 -translate-x-1/2">
          <Logo tone="light" />
        </div>
      </div>

      <main className="relative z-10 -mt-28 flex-grow px-margin-mobile pb-section-padding md:-mt-36">
        <div className="mx-auto w-full max-w-[620px]">
          <div className="mb-8 text-center">
            <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-on-secondary shadow-lg ring-8 ring-background">
              <span className="material-symbols-outlined text-[34px]">check</span>
            </span>
            <p className="eyebrow mb-3 justify-center">Payment received</p>
            <h1 className="font-display-lg-mobile text-[38px] font-bold leading-[1.05] tracking-[-0.02em] text-on-surface md:text-[52px]">
              See you on <em className="text-primary not-italic">the water.</em>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-[16px] text-on-surface-variant">Your reservation has been successfully placed.</p>
          </div>

          {/* Ticket */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 bg-primary px-6 py-5 text-on-primary">
              <div className="min-w-0">
                <p className="font-label-sm text-[10px] uppercase tracking-[0.16em] text-on-primary/70">Booking ID</p>
                <p className="mt-1 font-mono text-[20px] font-semibold tracking-wider">#{booking.bookingId}</p>
              </div>
              <span className="material-symbols-outlined text-[32px] text-primary-fixed">confirmation_number</span>
            </div>

            <dl className="divide-y divide-outline-variant/60 px-6 py-2 text-[15px]">
              <Row label="Homestay">{booking.homestay?.title}</Row>
              <Row label="Date">{formatDate(booking.slots[0]?.date)}</Row>
              <Row label="Stay type">{period === 'night' ? 'Night Stay' : 'Day Stay'}</Row>
              <Row label="Guests">{booking.guestCount}</Row>
              <Row label="Booked by">
                {booking.guest?.fullName || booking.guestName}
                <span className="block font-normal text-on-surface-variant">{formatPhone(booking.contactPhone)}</span>
              </Row>
            </dl>

            {qr && (
              <div className="flex flex-col items-center border-t border-outline-variant/60 px-6 pb-5 pt-6 text-center">
                <img src={qr} alt={`QR code for booking ${booking.bookingId}`} width="160" height="160" className="h-40 w-40" />
                <p className="mt-3 font-label-sm text-[10px] uppercase tracking-[0.16em] text-on-surface-variant">Booking ID</p>
                <p className="mt-1 font-mono text-[17px] font-semibold tracking-wider text-on-surface">{booking.bookingId}</p>
                <p className="mt-1 text-[13px] text-on-surface-variant">Show this to your host at check-in</p>
              </div>
            )}

            {/* perforation */}
            <div className="relative flex items-center" aria-hidden="true">
              <span className="-ml-3 h-6 w-6 rounded-full bg-background ring-1 ring-outline-variant/60" />
              <span className="mx-2 h-px flex-1 border-t-2 border-dashed border-outline-variant" />
              <span className="-mr-3 h-6 w-6 rounded-full bg-background ring-1 ring-outline-variant/60" />
            </div>

            <div className="px-6 pb-6 pt-4 text-[15px]">
              <h2 className="mb-3 font-headline-md text-[20px] font-bold text-on-surface">Payment summary</h2>
              <dl>
                <Row label="Total stay amount">₹{inr(stayAmount)}</Row>
                {discount > 0 && (
                  <div className="flex items-start justify-between gap-4 py-2.5">
                    <dt className="text-on-surface-variant">Coupon {booking.coupon?.code}</dt>
                    <dd className="font-semibold text-secondary">−₹{inr(discount)}</dd>
                  </div>
                )}
              </dl>
              <div className="my-3 flex items-center justify-between rounded-md bg-secondary-container/70 px-4 py-3">
                <span className="flex items-center gap-2 font-semibold text-on-secondary-container">
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                  Advance paid (PayU)
                </span>
                <span className="font-semibold text-on-secondary-container">₹{inr(booking.advanceAmount)}</span>
              </div>
              <div className="flex items-end justify-between gap-4 pt-2">
                <span>
                  <span className="block font-semibold text-on-surface">Remaining amount</span>
                  <span className="block text-[13px] text-on-surface-variant">Payable to host upon arrival</span>
                </span>
                <span className="text-[28px] font-display font-bold text-tertiary">₹{inr(remaining)}</span>
              </div>

              {(bookingKitchen(booking) || booking.homestay?.boatPickupCharge > 0) && (
                <div className="mt-5 rounded-md bg-surface-container-low p-4 text-[14px]">
                  <p className="font-semibold text-on-surface">Optional extras</p>
                  <p className="mb-2 text-[12px] text-on-surface-variant">Paid separately to the host.</p>
                  {bookingKitchen(booking) && (
                    <div className="flex justify-between py-1">
                      <span className="text-on-surface-variant">Kitchen usage</span>
                      <span className="text-on-surface">
                        {bookingKitchen(booking).discounted && (
                          <span className="mr-1.5 text-on-surface-variant line-through">₹{inr(bookingKitchen(booking).originalCharge)}</span>
                        )}
                        {chargeText(bookingKitchen(booking).charge)}
                      </span>
                    </div>
                  )}
                  {booking.homestay.boatPickupCharge > 0 && (
                    <div className="flex justify-between py-1">
                      <span className="text-on-surface-variant">Boat pickup &amp; drop</span>
                      <span className="text-on-surface">₹{inr(booking.homestay.boatPickupCharge)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {!canOpenMyBookings && (
            <div className="mt-5 flex items-start gap-3 rounded-md border border-tertiary/25 bg-tertiary-container/60 p-4 text-[14px] text-on-tertiary-container">
              <span className="material-symbols-outlined text-[20px] text-tertiary">bookmark</span>
              <p>
                Please save your booking ID <span className="font-semibold">#{booking.bookingId}</span>. The host will contact you on{' '}
                {formatPhone(booking.contactPhone)} before your stay.
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {canOpenMyBookings && (
              <button type="button" onClick={() => navigate(`/bookings/${booking.bookingId}`)} className="btn-primary flex-1 py-3.5">
                <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                View my booking
              </button>
            )}
            <button type="button" onClick={() => navigate('/')} className="btn-ghost flex-1 py-3.5">
              <span className="material-symbols-outlined text-[18px]">home</span>
              Back to home
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
