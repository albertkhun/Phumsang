import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { getBookingById, cancelBooking } from '../api/bookingApi';

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

const STATUS_LABEL = {
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  pending_payment: 'Pending Payment',
};

function isUpcoming(booking) {
  if (booking.status !== 'confirmed') return false;
  const today = new Date().toISOString().slice(0, 10);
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
      <div className="bg-background min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-on-surface-variant">Loading booking…</p>
        </main>
        <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-error">{error || 'Booking not found.'}</p>
        </main>
        <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
      </div>
    );
  }

  const period = booking.slots[0]?.period;
  const perPersonPrice = period === 'night' ? booking.homestay?.nightPrice : booking.homestay?.dayPrice;
  const totalStayAmount = (perPersonPrice || 0) * booking.guestCount;
  const remaining = totalStayAmount - booking.advanceAmount;
  const homestayId = booking.homestay?._id;

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-8 pb-section-padding">
          <Link
            to="/bookings"
            className="inline-flex items-center gap-2 font-body-md text-body-md text-primary hover:text-primary/80 transition-colors mb-4"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Back to My Bookings
          </Link>

          <div className="flex items-start justify-between gap-4 mb-8">
            <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-on-surface">
              Booking Details
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-4 py-2 font-label-sm text-label-sm uppercase ${
                isUpcoming(booking)
                  ? 'bg-secondary-container text-on-secondary-container'
                  : booking.status === 'cancelled'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-surface-container-high text-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined filled text-[16px]">
                {booking.status === 'cancelled' ? 'cancel' : 'check_circle'}
              </span>
              {isUpcoming(booking) ? 'Upcoming' : STATUS_LABEL[booking.status]}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
            <div>
              {/* Homestay banner */}
              <div className="relative rounded-lg overflow-hidden mb-6 h-64">
                <img
                  src={booking.homestay?.coverImage?.url}
                  alt={booking.homestay?.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/70 to-transparent" />
                <div className="absolute bottom-4 left-6 text-inverse-on-surface">
                  <p className="font-headline-md text-[22px] font-semibold">{booking.homestay?.title}</p>
                  {booking.homestay?.address && (
                    <p className="flex items-center gap-1 font-body-md text-body-md opacity-90">
                      <span className="material-symbols-outlined text-[16px]">location_on</span>
                      {booking.homestay.address}
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-surface rounded-lg shadow-card p-6 flex justify-between items-center mb-6">
                <div>
                  <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                    Booking ID
                  </p>
                  <p className="font-headline-md text-[18px] font-semibold text-primary">
                    #{booking.bookingId}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                    Status
                  </p>
                  <p className="font-headline-md text-[18px] font-semibold text-on-surface">
                    {STATUS_LABEL[booking.status]}
                  </p>
                </div>
              </div>

              <div className="bg-surface rounded-lg shadow-card p-6">
                <h2 className="font-headline-md text-[20px] font-semibold text-on-surface pb-4 mb-4 border-b border-outline-variant/30">
                  Your Stay
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                      <span className="material-symbols-outlined text-[16px]">calendar_today</span>
                      Date
                    </p>
                    <p className="font-body-md text-body-md text-on-surface">
                      {formatDate(booking.slots[0]?.date)}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                      <span className="material-symbols-outlined text-[16px]">home</span>
                      Stay Type
                    </p>
                    <p className="font-body-md text-body-md text-on-surface">
                      {period === 'night' ? 'Night Stay' : 'Day Stay'}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                      <span className="material-symbols-outlined text-[16px]">group</span>
                      Guests
                    </p>
                    <p className="font-body-md text-body-md text-on-surface">
                      {booking.guestCount} Guests
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <aside className="lg:sticky lg:top-24 h-fit flex flex-col gap-4">
              <div className="bg-surface rounded-lg shadow-card p-6">
                <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
                  Payment Summary
                </h2>
                <div className="flex justify-between items-center mb-3">
                  <span className="font-body-md text-body-md text-on-surface-variant">
                    Total Stay Amount
                  </span>
                  <span className="font-body-md text-body-md text-on-surface font-semibold">
                    ₹{totalStayAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center mb-4 pb-4 border-b border-outline-variant/30">
                  <span className="font-body-md text-body-md text-primary">Advance Paid</span>
                  <span className="font-body-md text-body-md text-primary font-semibold">
                    ₹{booking.advanceAmount}
                  </span>
                </div>
                <div className="flex justify-between items-center mb-4">
                  <span className="font-body-md text-body-md text-on-surface font-semibold">
                    Remaining Amount
                  </span>
                  <span className="font-body-md text-body-md text-on-surface font-semibold">
                    ₹{remaining.toLocaleString('en-IN')}
                  </span>
                </div>

                {(booking.homestay?.kitchenCharge > 0 || booking.homestay?.boatPickupCharge > 0) && (
                  <div className="bg-surface-container-low rounded-md p-4">
                    <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                      <span className="material-symbols-outlined text-[16px]">info</span>
                      Optional Additional Charges
                    </p>
                    {booking.homestay.kitchenCharge > 0 && (
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-body-md text-body-md text-on-surface">Kitchen Usage</span>
                        <span className="font-body-md text-body-md text-on-surface">
                          ₹{booking.homestay.kitchenCharge}
                        </span>
                      </div>
                    )}
                    {booking.homestay.boatPickupCharge > 0 && (
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-body-md text-body-md text-on-surface">Boat Pickup &amp; Drop</span>
                        <span className="font-body-md text-body-md text-on-surface">
                          ₹{booking.homestay.boatPickupCharge}
                        </span>
                      </div>
                    )}
                    <p className="font-label-sm text-label-sm italic text-on-surface-variant">
                      These charges are optional and are not included in the stay total. They are paid
                      separately to the host.
                    </p>
                  </div>
                )}
              </div>

              {booking.status === 'confirmed' && (
                <>
                  <button
                    onClick={() => setShowContactHost(true)}
                    className="w-full bg-primary text-on-primary rounded-full px-6 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">chat</span>
                    Contact Host
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="w-full border border-outline-variant text-error rounded-full px-6 py-4 font-body-md text-body-md font-semibold hover:bg-error-container/20 transition-colors disabled:opacity-50"
                  >
                    {cancelling ? 'Cancelling…' : 'Cancel Booking'}
                  </button>
                  {cancelError && (
                    <p className="font-body-md text-body-md text-error">{cancelError}</p>
                  )}
                </>
              )}
            </aside>
          </div>
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />

      {showContactHost && (
        <div
          className="fixed inset-0 z-[60] bg-inverse-surface/60 flex items-center justify-center p-6"
          onClick={() => setShowContactHost(false)}
        >
          <div
            className="bg-surface rounded-lg max-w-sm w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
              Contact Host
            </h3>
            {booking.homestay?.contactName && (
              <p className="font-body-md text-body-md text-on-surface mb-1">
                {booking.homestay.contactName}
              </p>
            )}
            {booking.homestay?.contactPhone && (
              <a
                href={`tel:${booking.homestay.contactPhone}`}
                className="flex items-center gap-2 font-body-md text-body-md text-primary font-semibold"
              >
                <span className="material-symbols-outlined text-[18px]">call</span>
                {booking.homestay.contactPhone}
              </a>
            )}
            <button
              onClick={() => setShowContactHost(false)}
              className="mt-6 w-full bg-surface-container-low rounded-full px-6 py-3 font-body-md text-body-md font-semibold text-on-surface hover:bg-surface-container transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
