import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { getMyUpcomingBookings, getMyBookingHistory } from '../api/bookingApi';

const TABS = ['Upcoming', 'Completed', 'Cancelled'];

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

function BookingCard({ booking }) {
  const period = booking.slots[0]?.period;
  const perPersonPrice = period === 'night' ? booking.homestay?.nightPrice : booking.homestay?.dayPrice;
  const totalStayAmount = (perPersonPrice || 0) * booking.guestCount;
  const remaining = totalStayAmount - booking.advanceAmount;
  const hasOptionalCharges = booking.homestay?.kitchenCharge > 0 || booking.homestay?.boatPickupCharge > 0;

  return (
    <div className="bg-surface rounded-lg shadow-card p-6 flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-4">
        <h3 className="min-w-0 font-headline-md text-[20px] font-semibold text-on-surface leading-tight">
          {booking.homestay?.title}
        </h3>
        <span className="flex-shrink-0 bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm px-3 py-1 rounded-full">
          #{booking.bookingId}
        </span>
      </div>

      <div className="flex gap-8 mb-4">
        <div>
          <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">Date</p>
          <p className="font-body-md text-body-md text-on-surface">{formatDate(booking.slots[0]?.date)}</p>
        </div>
        <div>
          <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">Stay Type</p>
          <p className="font-body-md text-body-md text-on-surface">
            {period === 'night' ? 'Night Stay' : 'Day Stay'}
          </p>
        </div>
      </div>

      <div className="mb-4">
        <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">Guests</p>
        <p className="font-body-md text-body-md text-on-surface">{booking.guestCount} Guests</p>
      </div>

      <div className="bg-surface-container-low rounded-md p-4 mb-4">
        <div className="flex justify-between items-center mb-1">
          <span className="font-body-md text-body-md text-on-surface-variant">Total</span>
          <span className="font-headline-md text-[18px] font-semibold text-on-surface">
            ₹{totalStayAmount.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="font-body-md text-body-md text-on-surface-variant">Advance Paid</span>
          <span className="font-body-md text-body-md text-on-surface">₹{booking.advanceAmount}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="font-body-md text-body-md text-on-surface-variant">Remaining</span>
          <span className="font-body-md text-body-md text-on-surface">
            ₹{remaining.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {hasOptionalCharges && (
        <div className="mb-4">
          <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
            Optional Additional Charges (Not included in total)
          </p>
          {booking.homestay.kitchenCharge > 0 && (
            <div className="flex justify-between items-center">
              <span className="font-body-md text-body-md text-on-surface">Kitchen Usage</span>
              <span className="font-body-md text-body-md text-on-surface">₹{booking.homestay.kitchenCharge}</span>
            </div>
          )}
          {booking.homestay.boatPickupCharge > 0 && (
            <div className="flex justify-between items-center">
              <span className="font-body-md text-body-md text-on-surface">Boat Pickup &amp; Drop</span>
              <span className="font-body-md text-body-md text-on-surface">₹{booking.homestay.boatPickupCharge}</span>
            </div>
          )}
        </div>
      )}

      <Link
        to={`/bookings/${booking.bookingId}`}
        className="mt-auto text-center bg-primary text-on-primary rounded-full px-6 py-4 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors"
      >
        View Booking
      </Link>
    </div>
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

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-12">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-on-surface mb-2">
            My Bookings
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-8">
            View and manage your homestay bookings.
          </p>

          <div className="flex gap-6 md:gap-8 overflow-x-auto border-b border-outline-variant/30 mb-10 -mx-margin-mobile px-margin-mobile md:mx-0 md:px-0">
            {TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-shrink-0 pb-3 font-body-lg text-body-lg font-semibold transition-colors border-b-2 ${
                  activeTab === tab
                    ? 'text-primary border-primary'
                    : 'text-on-surface-variant border-transparent hover:text-on-surface'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </section>

        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pb-section-padding">
          {loading && (
            <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
              Loading your bookings…
            </p>
          )}

          {!loading && error && (
            <p className="font-body-md text-body-md text-error text-center py-12">{error}</p>
          )}

          {!loading && !error && bookingsForTab.length === 0 && (
            <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
              No {activeTab.toLowerCase()} bookings.
            </p>
          )}

          {!loading && !error && bookingsForTab.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bookingsForTab.map((booking) => (
                <BookingCard key={booking.bookingId} booking={booking} />
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
