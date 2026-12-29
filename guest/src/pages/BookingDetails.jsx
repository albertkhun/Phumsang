import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { EmptyState, StatusChip } from '../components/common/PageBits';
import { getBookingById, cancelBooking } from '../api/bookingApi';
import { cldUrl } from '../utils/image';
import { bookingKitchen, chargeText } from '../utils/homestay';
import { formatTime } from '../utils/stayTimes';

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

const STATUS_LABEL = {
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  pending_payment: 'Pending Payment',
  expired: 'Expired',
};

function isUpcoming(booking) {
  if (booking.status !== 'confirmed') return false;
  // Today where the guest is (toISOString is UTC, a day behind in the Indian morning).
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return booking.slots.some((s) => s.date >= today);
}

export default function BookingDetails() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [showContactHost, setShowContactHost] = useState(false);

  const fetchBooking = () => {
    setLoading(true);
    getBookingById(bookingId)
      .then((res) => setBooking(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(fetchBooking, [bookingId]);

  const handleCancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelBooking(bookingId);
      fetchBooking();
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="mx-auto w-full max-w-container-max flex-grow px-margin-mobile pb-bottom-bar pt-[104px] md:px-gutter md:pb-16">
          <div className="animate-pulse space-y-4">
            <div className="h-10 w-1/2 rounded bg-surface-container" />
            <div className="h-64 rounded-lg bg-surface-container" />
            <span className="sr-only">Loading booking…</span>
          </div>
        </main>
        <Footer />
        <BottomNav />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="flex flex-grow items-center justify-center px-margin-mobile pb-bottom-bar pt-[104px] md:pb-16">
          <EmptyState tone="error" icon="receipt_long" title="Booking not found" text={error || 'Booking not found.'} actionLabel="My bookings" actionTo="/bookings" />
        </main>
        <Footer />
        <BottomNav />
      </div>
    );
  }

  const period = booking.slots[0]?.period;
  const perPersonPrice = period === 'night' ? booking.homestay?.nightPrice : booking.homestay?.dayPrice;
  const totalStayAmount = booking.totalAmount ?? (perPersonPrice || 0) * booking.guestCount; // stored at booking time
  const remaining = Math.max(totalStayAmount - (booking.discountAmount || 0) - booking.advanceAmount, 0);
  const homestayId = booking.homestay?._id;

  const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');
  const upcoming = isUpcoming(booking);

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />

      <main className="flex-grow pb-bottom-bar pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile md:pb-section-padding pt-8 md:px-gutter md:pt-12">
          <Link
            to="/bookings"
            className="mb-6 flex w-fit items-center gap-1.5 font-body-md text-[14px] font-medium text-on-surface-variant transition-colors hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Back to my bookings
          </Link>

          {/* Photo header */}
          <div className="relative mb-10 h-[260px] overflow-hidden rounded-lg bg-surface-container md:h-[340px]">
            {booking.homestay?.coverImage?.url && (
              <img src={cldUrl(booking.homestay.coverImage.url, 1000)} decoding="async" alt={booking.homestay?.title} className="h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/25 to-transparent" />
            <div className="absolute left-5 top-5">
              <StatusChip status={booking.status} label={upcoming ? 'Upcoming' : STATUS_LABEL[booking.status]} />
            </div>
            <div className="absolute bottom-6 left-6 right-6 text-white md:bottom-8 md:left-8">
              <p className="mb-2 font-mono text-[13px] tracking-wider text-white/70">Booking #{booking.bookingId}</p>
              <h1 className="font-display-lg-mobile text-[32px] font-bold leading-[1.05] tracking-[-0.02em] md:text-[48px]">{booking.homestay?.title}</h1>
              {booking.homestay?.address && (
                <p className="mt-2 flex items-center gap-1 font-body-md text-[14px] text-white/80">
                  <span className="material-symbols-outlined text-[16px]">location_on</span>
                  {booking.homestay.address}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
            <div className="min-w-0">
              <h2 className="mb-5 font-headline-md text-[26px] font-bold text-on-surface">Your stay</h2>
              <div className={`grid gap-3 ${booking.stay ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
                {[
                  ...(booking.stay
                    ? [
                        { icon: 'login', label: 'Check-in', value: formatTime(booking.stay.checkInTime), note: formatDate(booking.stay.checkInDate) },
                        { icon: 'logout', label: 'Check-out', value: formatTime(booking.stay.checkOutTime), note: formatDate(booking.stay.checkOutDate) },
                      ]
                    : [{ icon: 'calendar_today', label: 'Date', value: formatDate(booking.slots[0]?.date) }]),
                  { icon: period === 'night' ? 'dark_mode' : 'light_mode', label: 'Stay type', value: period === 'night' ? 'Night Stay' : 'Day Stay' },
                  { icon: 'group', label: 'Guests', value: `${booking.guestCount} ${booking.guestCount === 1 ? 'Guest' : 'Guests'}` },
                ].map((f) => (
                  <div key={f.label} className="card p-5">
                    <p className="mb-2 flex items-center gap-1.5 font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
                      <span className="material-symbols-outlined text-[16px] text-tertiary">{f.icon}</span>
                      {f.label}
                    </p>
                    <p className="text-[20px] font-display font-bold text-on-surface">{f.value}</p>
                    {f.note && <p className="mt-1 font-body-md text-[13px] text-on-surface-variant">{f.note}</p>}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-center justify-between rounded-md border border-outline-variant/70 bg-surface-container-low/60 px-5 py-4 font-body-md">
                <div>
                  <p className="font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">Booking ID</p>
                  <p className="mt-1 font-mono text-[16px] font-semibold tracking-wider text-on-surface">#{booking.bookingId}</p>
                </div>
                <div className="text-right">
                  <p className="font-label-sm text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">Status</p>
                  <p className="mt-1 text-[15px] font-semibold text-on-surface">{STATUS_LABEL[booking.status]}</p>
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <aside className="flex h-fit flex-col gap-3 lg:sticky lg:top-24">
              <div className="card p-6 font-body-md text-[14px]">
                <h2 className="mb-4 font-headline-md text-[20px] font-display font-bold text-on-surface">Payment summary</h2>
                <div className="flex items-center justify-between py-2">
                  <span className="text-on-surface-variant">Total stay amount</span>
                  <span className="font-semibold text-on-surface">₹{inr(totalStayAmount)}</span>
                </div>
                <div className="my-2 flex items-center justify-between rounded-md bg-secondary-container/70 px-4 py-3">
                  <span className="flex items-center gap-2 font-semibold text-on-secondary-container">
                    <span className="material-symbols-outlined text-[18px]">verified</span>
                    Advance paid
                  </span>
                  <span className="font-semibold text-on-secondary-container">₹{inr(booking.advanceAmount)}</span>
                </div>
                <div className="flex items-end justify-between border-t border-dashed border-outline-variant pt-3">
                  <span>
                    <span className="block font-semibold text-on-surface">Remaining amount</span>
                    <span className="block text-[12px] text-on-surface-variant">Paid to your host</span>
                  </span>
                  <span className="text-[26px] font-display font-bold text-tertiary">₹{inr(remaining)}</span>
                </div>

                {(bookingKitchen(booking) || booking.homestay?.boatPickupCharge > 0) && (
                  <div className="mt-5 rounded-md bg-surface-container-low p-4">
                    <p className="font-semibold text-on-surface">Optional extras</p>
                    {bookingKitchen(booking) && (
                      <div className="mt-2 flex justify-between">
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
                      <div className="mt-1 flex justify-between">
                        <span className="text-on-surface-variant">Boat pickup &amp; drop</span>
                        <span className="text-on-surface">₹{inr(booking.homestay.boatPickupCharge)}</span>
                      </div>
                    )}
                    <p className="mt-2 text-[12px] italic text-on-surface-variant">
                      These charges are optional and are not included in the stay total. They are paid separately to the host.
                    </p>
                  </div>
                )}
              </div>

              {booking.status === 'confirmed' && (
                <>
                  <button type="button" onClick={() => setShowContactHost(true)} className="btn-primary w-full py-3.5">
                    <span className="material-symbols-outlined text-[18px]">chat</span>
                    Contact host
                  </button>
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="btn w-full border border-outline-variant bg-transparent py-3.5 text-error hover:border-error/40 hover:bg-error-container/40"
                  >
                    {cancelling ? 'Cancelling…' : 'Cancel booking'}
                  </button>
                  {cancelError && <p className="rounded-md bg-error-container px-4 py-3 font-body-md text-[14px] text-on-error-container">{cancelError}</p>}
                </>
              )}
            </aside>
          </div>
        </section>
      </main>

      <Footer />
      <BottomNav />

      {showContactHost && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#111827]/60 p-4 backdrop-blur-sm sm:items-center" onClick={() => setShowContactHost(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="contact-host-title" className="card w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <p className="eyebrow mb-3">Your host</p>
            <h3 id="contact-host-title" className="mb-4 font-headline-md text-[24px] font-bold text-on-surface">
              {booking.homestay?.contactName || 'Contact host'}
            </h3>
            {booking.homestay?.contactPhone && (
              <a href={`tel:${booking.homestay.contactPhone}`} className="btn-accent w-full py-3.5">
                <span className="material-symbols-outlined text-[18px]">call</span>
                {booking.homestay.contactPhone}
              </a>
            )}
            <button type="button" onClick={() => setShowContactHost(false)} className="btn-ghost mt-3 w-full py-3">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
