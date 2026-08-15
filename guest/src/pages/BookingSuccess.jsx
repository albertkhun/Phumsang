import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getBookingById } from '../api/bookingApi';

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function BookingSuccess() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getBookingById(bookingId)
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
  }, [bookingId]);

  if (loading) {
    return (
      <div className="bg-background min-h-screen flex items-center justify-center">
        <p className="font-body-md text-body-md text-on-surface-variant">Loading your booking…</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="bg-background min-h-screen flex items-center justify-center">
        <p className="font-body-md text-body-md text-error">{error || 'Booking not found.'}</p>
      </div>
    );
  }

  // Total stay amount isn't stored directly on the booking; it's guestCount × per-person price
  // for the booked stay type, same calculation shown at checkout. Homestay is populated on the
  // booking so the real price is available here.
  const period = booking.slots[0]?.period;
  const perPersonPrice = period === 'night' ? booking.homestay?.nightPrice : booking.homestay?.dayPrice;
  const stayAmount = (perPersonPrice || 0) * booking.guestCount;
  const remaining = stayAmount - booking.advanceAmount;

  return (
    <div className="bg-background text-on-surface font-body-md min-h-screen flex flex-col antialiased relative overflow-x-hidden">
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary-container rounded-full blur-[120px] opacity-20" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-secondary-container rounded-full blur-[120px] opacity-40" />
      </div>

      <main className="flex-grow flex items-center justify-center p-margin-mobile md:p-gutter z-10 py-section-padding">
        <div className="w-full max-w-[600px] bg-surface/80 backdrop-blur-md shadow-card rounded-lg p-6 md:p-10 border border-outline-variant/30">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-primary-container/10 rounded-full mb-6">
              <span className="material-symbols-outlined filled text-[48px] text-primary">check_circle</span>
            </div>
            <h1 className="font-display-lg-mobile text-display-lg-mobile md:font-display-lg md:text-display-lg text-primary mb-2">
              Booking Confirmed!
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Your reservation has been successfully placed.
            </p>
          </div>

          <div className="bg-surface-container-low rounded p-6 mb-8">
            <div className="flex justify-between items-center mb-6 pb-6 border-b border-outline-variant/30">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Booking ID
              </span>
              <span className="font-headline-md text-headline-md text-primary">#{booking.bookingId}</span>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Homestay</span>
                <span className="font-semibold text-on-surface text-right">{booking.homestay?.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Date</span>
                <span className="font-semibold text-on-surface">{formatDate(booking.slots[0]?.date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Stay Type</span>
                <span className="font-semibold text-on-surface">
                  {period === 'night' ? 'Night Stay' : 'Day Stay'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Guests</span>
                <span className="font-semibold text-on-surface">{booking.guestCount}</span>
              </div>
            </div>
          </div>

          <div className="bg-surface-container-low rounded p-6 mb-8 border border-primary/10 relative overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />
            <h3 className="font-headline-md text-headline-md text-primary mb-4">Payment Summary</h3>
            <div className="space-y-3 mb-6 pb-6 border-b border-outline-variant/30">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Total Stay Amount</span>
                <span className="font-semibold">₹{stayAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center bg-primary-container/5 p-2 rounded-md">
                <span className="text-primary font-semibold flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                  Advance Paid (Razorpay)
                </span>
                <span className="font-semibold text-primary">₹{booking.advanceAmount}</span>
              </div>
              <div className="flex justify-between pt-2">
                <span className="text-on-surface font-semibold">Remaining Amount</span>
                <span className="font-semibold text-error">₹{remaining.toLocaleString('en-IN')}</span>
              </div>
              <p className="text-sm text-on-surface-variant/80 text-right italic">
                (Payable to host upon arrival)
              </p>
            </div>

            {(booking.homestay?.kitchenCharge > 0 || booking.homestay?.boatPickupCharge > 0) && (
              <div>
                <h4 className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider mb-3">
                  Optional Additional Charges
                </h4>
                <div className="space-y-2 mb-3">
                  {booking.homestay.kitchenCharge > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-on-surface-variant">Kitchen Usage</span>
                      <span className="text-on-surface">₹{booking.homestay.kitchenCharge}</span>
                    </div>
                  )}
                  {booking.homestay.boatPickupCharge > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-on-surface-variant">Boat Pickup &amp; Drop</span>
                      <span className="text-on-surface">₹{booking.homestay.boatPickupCharge}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-start gap-2 text-xs text-on-surface-variant/80 bg-surface p-3 rounded-md border border-outline-variant/20">
                  <span className="material-symbols-outlined text-[16px] mt-0.5">info</span>
                  <p>Optional charges are paid separately to the host.</p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-4 mt-8">
            <button
              onClick={() => navigate(`/bookings/${booking.bookingId}`)}
              className="flex-1 bg-primary text-on-primary py-4 px-6 rounded-full font-label-sm text-label-sm uppercase tracking-wider hover:bg-primary-container transition-all duration-300 transform hover:-translate-y-1 hover:shadow-lg flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">receipt_long</span>
              View My Booking
              <span aria-hidden="true">→</span>
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex-1 border-2 border-primary text-primary py-4 px-6 rounded-full font-label-sm text-label-sm uppercase tracking-wider hover:bg-primary/5 transition-all duration-300 flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">home</span>
              Back to Home
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
