import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { PageHeader, EmptyState, StatusChip } from '../components/common/PageBits';
import { getMyUpcomingBookings, getMyBookingHistory } from '../api/bookingApi';
import { cldUrl } from '../utils/image';
import { bookingKitchen, chargeText } from '../utils/homestay';
import { formatTime } from '../utils/stayTimes';

const TABS = ['Upcoming', 'Completed', 'Cancelled'];

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');

function BookingCard({ booking }) {
  const period = booking.slots[0]?.period;
  const perPersonPrice = period === 'night' ? booking.homestay?.nightPrice : booking.homestay?.dayPrice;
  const totalStayAmount = booking.totalAmount ?? (perPersonPrice || 0) * booking.guestCount; // stored at booking time
  const remaining = Math.max(totalStayAmount - (booking.discountAmount || 0) - booking.advanceAmount, 0);
  const kitchen = bookingKitchen(booking);
  const hasOptionalCharges = !!kitchen || booking.homestay?.boatPickupCharge > 0;
  const d = booking.slots[0]?.date ? new Date(`${booking.slots[0].date}T00:00:00`) : null;

  return (
    <article className="card group flex flex-col overflow-hidden sm:flex-row">
      {/* Image + date stamp */}
      <Link to={`/bookings/${booking.bookingId}`} className="relative block aspect-[16/9] flex-shrink-0 overflow-hidden bg-surface-container sm:aspect-auto sm:w-[220px]">
        {booking.homestay?.coverImage?.url && (
          <img src={cldUrl(booking.homestay.coverImage.url, 600)} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
        )}
        {d && (
          <span className="absolute left-3 top-3 flex w-14 flex-col items-center rounded-md bg-surface-bright/95 py-1.5 text-on-surface shadow-sm backdrop-blur">
            <span className="font-label-sm text-[9px] uppercase tracking-[0.14em] text-tertiary">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
            <span className="text-[22px] font-display font-bold leading-none">{d.getDate()}</span>
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col p-5 md:p-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <StatusChip status={booking.status} />
          <span className="font-mono text-[12px] text-on-surface-variant">#{booking.bookingId}</span>
        </div>
        <h3 className="truncate font-headline-md text-[22px] font-bold leading-tight text-on-surface">{booking.homestay?.title}</h3>
        <p className="mt-1 font-body-md text-[14px] text-on-surface-variant">
          {formatDate(booking.slots[0]?.date)} · {period === 'night' ? 'Night Stay' : 'Day Stay'} · {booking.guestCount} {booking.guestCount === 1 ? 'guest' : 'guests'}
        </p>
        {booking.stay && (
          <p className="mt-1 font-body-md text-[13px] text-on-surface-variant">
            Check-in {formatTime(booking.stay.checkInTime)} · Check-out {formatTime(booking.stay.checkOutTime)}
            {booking.stay.checkOutDate !== booking.stay.checkInDate && `, ${formatDate(booking.stay.checkOutDate)}`}
          </p>
        )}

        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-outline-variant/70 pt-4 font-body-md">
          <div>
            <dt className="font-label-sm text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">Total</dt>
            <dd className="mt-1 text-[18px] font-display font-bold text-on-surface">₹{inr(totalStayAmount)}</dd>
          </div>
          <div>
            <dt className="font-label-sm text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">Advance paid</dt>
            <dd className="mt-1 text-[15px] font-semibold text-on-surface">₹{inr(booking.advanceAmount)}</dd>
          </div>
          <div>
            <dt className="font-label-sm text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">Remaining</dt>
            <dd className="mt-1 text-[15px] font-semibold text-tertiary">₹{inr(remaining)}</dd>
          </div>
        </dl>

        {hasOptionalCharges && (
          <p className="mt-3 font-body-md text-[12px] text-on-surface-variant">
            Optional extras (not included):{' '}
            {[
              kitchen && `Kitchen ${chargeText(kitchen.charge)}${kitchen.discounted ? ' (offer)' : ''}`,
              booking.homestay.boatPickupCharge > 0 && `Boat pickup ₹${inr(booking.homestay.boatPickupCharge)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}

        <Link
          to={`/bookings/${booking.bookingId}`}
          className="mt-5 inline-flex w-fit items-center gap-1.5 font-body-md text-[14px] font-semibold text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
        >
          View booking
          <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">arrow_forward</span>
        </Link>
      </div>
    </article>
  );
}

export default function MyBookings() {
  const [activeTab, setActiveTab] = useState('Upcoming');
  const [upcoming, setUpcoming] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getMyUpcomingBookings(), getMyBookingHistory()])
      .then(([upcomingRes, historyRes]) => {
        if (cancelled) return;
        setUpcoming(upcomingRes.data);
        setHistory(historyRes.data);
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

  const bookingsForTab =
    activeTab === 'Upcoming'
      ? upcoming
      : activeTab === 'Completed'
        ? history.filter((b) => b.status === 'completed')
        : history.filter((b) => b.status === 'cancelled');

  const counts = {
    Upcoming: upcoming.length,
    Completed: history.filter((b) => b.status === 'completed').length,
    Cancelled: history.filter((b) => b.status === 'cancelled').length,
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex-grow pb-bottom-bar pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile md:pb-section-padding pt-12 md:px-gutter md:pt-20">
          <PageHeader eyebrow="Trips" title={<>My <em>bookings</em></>} text="View and manage your homestay bookings." />

          <div role="tablist" aria-label="Booking status" className="mb-10 grid grid-cols-3 gap-2 md:flex">
            {TABS.map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border px-2 py-2.5 font-body-md text-[13px] font-semibold transition-colors md:gap-2 md:px-5 md:text-[14px] ${
                    active
                      ? 'border-on-surface bg-on-surface text-background'
                      : 'border-outline-variant bg-surface-bright text-on-surface-variant hover:border-on-surface/40 hover:text-on-surface'
                  }`}
                >
                  {tab}
                  {!loading && (
                    <span className={`rounded-full px-1.5 text-[11px] ${active ? 'bg-background/20' : 'bg-surface-container'}`}>{counts[tab]}</span>
                  )}
                </button>
              );
            })}
          </div>

          {loading && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-[220px] animate-pulse rounded-lg bg-surface-container" />
              ))}
              <span className="sr-only">Loading your bookings…</span>
            </div>
          )}

          {!loading && error && <EmptyState tone="error" icon="cloud_off" title="Couldn't load bookings" text={error} />}

          {!loading && !error && bookingsForTab.length === 0 && (
            <EmptyState
              icon="luggage"
              title={`No ${activeTab.toLowerCase()} bookings`}
              text={activeTab === 'Upcoming' ? 'Your next stay on Loktak Lake will show up here.' : `No ${activeTab.toLowerCase()} bookings.`}
              actionLabel={activeTab === 'Upcoming' ? 'Find a homestay' : undefined}
              actionTo={activeTab === 'Upcoming' ? '/explore' : undefined}
            />
          )}

          {!loading && !error && bookingsForTab.length > 0 && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {bookingsForTab.map((booking) => (
                <BookingCard key={booking.bookingId} booking={booking} />
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
