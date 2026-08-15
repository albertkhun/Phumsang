import { Link, useNavigate, useParams } from 'react-router-dom';
import useOwnerBookingById from './useOwnerBookingById';
import Loader from '../../components/common/Loader';
import { formatDate, bookingStatusStyles, bookingStatusLabel, paymentStatusStyles } from './bookingDisplay';

function Field({ label, children }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{label}</p>
      <div className="mt-1 text-sm font-medium text-ink-900">{children}</div>
    </div>
  );
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { booking, loading, error } = useOwnerBookingById(id);

  if (loading) return <Loader label="Loading booking..." />;

  if (!booking) {
    return (
      <div className="p-6 text-center md:p-10">
        <p className="text-ink-700">{error || 'Booking not found.'}</p>
        <Link to="/bookings" className="mt-3 inline-block text-sm font-semibold text-lake-700 hover:underline">
          &larr; Back to Bookings
        </Link>
      </div>
    );
  }

  const homestay = booking.homestay || {};
  const hasKitchenCharge = homestay.kitchenCharge > 0;
  const hasBoatCharge = homestay.boatPickupCharge > 0;
  const initials = (booking.guest?.fullName || booking.guest?.phone || '?').charAt(0).toUpperCase();

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <button
        type="button"
        onClick={() => navigate('/bookings')}
        className="flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-lake-700"
      >
        <BackIcon className="h-4 w-4" />
        Back to Bookings
      </button>

      <h1 className="mt-3 font-display text-2xl font-bold text-ink-900 md:text-3xl">Booking Details</h1>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-ink-900">Booking Information</h2>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${bookingStatusStyles[booking.status]}`}>
                {bookingStatusLabel[booking.status]}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-5">
              <Field label="Booking ID">#{booking.bookingId}</Field>
              <Field label="Date">
                {new Date(booking.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </Field>
            </div>

            <div className="mt-5 border-t border-ink-500/10 pt-5">
              <Field label="Homestay Name">
                <Link to={`/homestays/${homestay._id}`} className="text-lake-700 hover:underline">
                  {homestay.title || '—'}
                </Link>
              </Field>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-5">
              <Field label="Stay Type">
                {booking.slots[0]?.period ? `${booking.slots[0].period} Stay` : '—'}
              </Field>
              <Field label="Guests">{booking.guestCount} Guests</Field>
            </div>

            <div className="mt-5 border-t border-ink-500/10 pt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Dates Booked</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {booking.slots.map((s) => (
                  <span key={`${s.date}-${s.period}`} className="rounded-full bg-lake-50 px-3 py-1.5 text-sm text-lake-700">
                    {formatDate(s.date)} &middot; <span className="capitalize">{s.period}</span>
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink-900">Guest Information</h2>
            <div className="mt-4 flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lake-100 text-sm font-semibold text-lake-700">
                {initials}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-900">{booking.guest?.fullName || 'Guest'}</p>
                <p className="text-xs text-ink-500">Primary Guest</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-5 border-t border-ink-500/10 pt-5">
              <Field label="Phone">{booking.contactPhone || booking.guest?.phone}</Field>
            </div>
          </section>

          {(hasKitchenCharge || hasBoatCharge) && (
            <section className="card p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink-900">Additional Charges</h2>
              <p className="mt-1 text-xs text-ink-500">Payable directly at the homestay, not part of the advance.</p>
              <div className="mt-4 space-y-2.5 text-sm">
                {hasKitchenCharge && (
                  <div className="flex justify-between text-ink-700">
                    <span>Kitchen use charge</span>
                    <span className="font-medium text-ink-900">₹{homestay.kitchenCharge}.00</span>
                  </div>
                )}
                {hasBoatCharge && (
                  <div className="flex justify-between text-ink-700">
                    <span>Boat pickup &amp; drop charge</span>
                    <span className="font-medium text-ink-900">₹{homestay.boatPickupCharge}.00</span>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="card h-fit p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-ink-900">Payment Summary</h2>

          <div className="mt-4 flex items-center justify-between border-t border-ink-500/10 pt-4">
            <span className="text-sm text-ink-700">Advance Paid</span>
            <span className="font-display text-lg font-bold text-ink-900">₹{booking.advanceAmount}.00</span>
          </div>

          <div className="mt-4 rounded-xl bg-sand-100 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">Advance Paid</span>
              <span className="text-sm font-semibold text-ink-900">₹{booking.advanceAmount}.00</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">Payment Status</span>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                  paymentStatusStyles[booking.payment?.status] || 'bg-sand-200 text-ink-700'
                }`}
              >
                {booking.payment?.status || 'pending'}
              </span>
            </div>
          </div>

          {booking.payment?.razorpayPaymentId && (
            <p className="mt-3 break-all text-xs text-ink-500">Payment ref: {booking.payment.razorpayPaymentId}</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function BackIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
