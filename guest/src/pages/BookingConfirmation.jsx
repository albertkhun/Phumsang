import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { getHomestayById } from '../api/homestayApi';
import { initiateBooking, verifyPayment } from '../api/bookingApi';
import { getPublicConfig } from '../api/configApi';
import { loadRazorpayScript } from '../utils/loadRazorpay';
import { useAuth } from '../context/AuthContext';

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function BookingConfirmation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const homestayId = searchParams.get('homestayId');
  const date = searchParams.get('date');
  const type = searchParams.get('type'); // 'day' | 'night'

  const [homestay, setHomestay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const [guestCount, setGuestCount] = useState(1);
  const [contactPhone, setContactPhone] = useState('');

  useEffect(() => {
    if (!homestayId) {
      setError('Missing homestay selection.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    getHomestayById(homestayId)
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
  }, [homestayId]);

  useEffect(() => {
    if (user?.phone) setContactPhone(user.phone);
  }, [user]);

  const perPersonPrice = homestay ? (type === 'night' ? homestay.nightPrice : homestay.dayPrice) : 0;
  const totalStayAmount = perPersonPrice * guestCount;
  const ADVANCE_PER_SLOT = 500; // matches Booking.ADVANCE_PER_SLOT on the backend for a single slot
  const remainingAmount = totalStayAmount - ADVANCE_PER_SLOT;

  const handlePay = async () => {
    if (!contactPhone) {
      setSubmitError('Phone number is required.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) throw new Error('Unable to load payment gateway. Please try again.');

      const initRes = await initiateBooking({
        homestayId,
        slots: [{ date, period: type }],
        guestCount,
        contactPhone,
      });

      const { booking, razorpayOrder, razorpayKeyId } = initRes.data;
      let keyId = razorpayKeyId;
      if (!keyId) {
        const configRes = await getPublicConfig();
        keyId = configRes.data.razorpayKeyId;
      }

      const rzp = new window.Razorpay({
        key: keyId,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        name: 'PhumdhiX',
        description: homestay?.title,
        order_id: razorpayOrder.id,
        prefill: { contact: contactPhone },
        theme: { color: '#00342b' },
        handler: async (response) => {
          try {
            await verifyPayment({
              bookingId: booking.bookingId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            navigate(`/booking/success/${booking.bookingId}`);
          } catch (err) {
            setSubmitError(err.message || 'Payment verification failed.');
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      });

      rzp.open();
    } catch (err) {
      setSubmitError(err.message || 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-background min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center">
          <p className="font-body-md text-body-md text-on-surface-variant">Loading…</p>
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

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-8 pb-section-padding">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-primary mb-8">
            Confirm your booking
          </h1>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
            <div>
              {/* Homestay summary */}
              <div className="bg-surface rounded-lg shadow-card p-4 flex items-center gap-4 mb-8">
                <img
                  src={homestay.coverImage?.url}
                  alt={homestay.title}
                  className="h-20 w-20 rounded-md object-cover flex-shrink-0"
                />
                <div className="min-w-0">
                  {homestay.address && (
                    <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                      <span className="material-symbols-outlined text-[14px]">location_on</span>
                      {homestay.address}
                    </p>
                  )}
                  <p className="font-headline-md text-[18px] font-semibold text-on-surface truncate">
                    {homestay.title}
                  </p>
                </div>
              </div>

              <hr className="border-outline-variant/30 mb-8" />

              <h2 className="font-headline-md text-[20px] font-semibold text-primary mb-4">Your trip</h2>
              <div className="flex flex-wrap gap-10 mb-8">
                <div>
                  <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                    <span className="material-symbols-outlined text-[16px]">calendar_today</span>
                    Dates
                  </p>
                  <p className="font-body-md text-body-md text-on-surface">{formatDate(date)}</p>
                </div>
                <div>
                  <p className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant uppercase mb-1">
                    <span className="material-symbols-outlined text-[16px]">home</span>
                    Stay Type
                  </p>
                  <p className="font-body-md text-body-md text-on-surface">
                    {type === 'night' ? 'Night Stay' : 'Day Stay'}
                  </p>
                </div>
              </div>

              <hr className="border-outline-variant/30 mb-8" />

              <h2 className="font-headline-md text-[20px] font-semibold text-primary mb-4">
                Number of Guests
              </h2>
              <div className="bg-surface rounded-md border border-outline-variant/30 flex items-center justify-between px-6 py-4 mb-8">
                <span className="font-body-md text-body-md text-on-surface">Guests</span>
                <div className="flex items-center gap-4">
                  <button
                    aria-label="Decrease guests"
                    onClick={() => setGuestCount((c) => Math.max(1, c - 1))}
                    className="h-9 w-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">remove</span>
                  </button>
                  <span className="font-body-md text-body-md text-on-surface font-semibold w-4 text-center">
                    {guestCount}
                  </span>
                  <button
                    aria-label="Increase guests"
                    onClick={() =>
                      setGuestCount((c) => (homestay.maxGuests ? Math.min(homestay.maxGuests, c + 1) : c + 1))
                    }
                    className="h-9 w-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">add</span>
                  </button>
                </div>
              </div>

              <hr className="border-outline-variant/30 mb-8" />

              {(homestay.kitchenCharge > 0 || homestay.boatPickupCharge > 0) && (
                <>
                  <h2 className="font-headline-md text-[20px] font-semibold text-primary mb-1">
                    Additional Charges{' '}
                    <span className="font-body-md text-body-md font-normal text-on-surface-variant">
                      (Optional — paid separately)
                    </span>
                  </h2>
                  <div className="flex flex-col gap-3 mt-4 mb-8">
                    {homestay.kitchenCharge > 0 && (
                      <div className="flex items-center justify-between bg-surface-container-low rounded-md px-4 py-3">
                        <span className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
                          <span className="material-symbols-outlined text-[18px]">kitchen</span>
                          Kitchen Usage
                        </span>
                        <span className="font-body-md text-body-md font-semibold text-on-surface">
                          ₹{homestay.kitchenCharge}
                        </span>
                      </div>
                    )}
                    {homestay.boatPickupCharge > 0 && (
                      <div className="flex items-center justify-between bg-surface-container-low rounded-md px-4 py-3">
                        <span className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
                          <span className="material-symbols-outlined text-[18px]">directions_boat</span>
                          Boat Pickup &amp; Drop
                        </span>
                        <span className="font-body-md text-body-md font-semibold text-on-surface">
                          ₹{homestay.boatPickupCharge}
                        </span>
                      </div>
                    )}
                  </div>
                  <hr className="border-outline-variant/30 mb-8" />
                </>
              )}

              <h2 className="font-headline-md text-[20px] font-semibold text-primary mb-4">Contact Info</h2>
              <div className="bg-surface rounded-md border border-outline-variant/30 p-4">
                <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                  Phone Number
                </label>
                <div className="flex items-center gap-2 bg-surface-container-low rounded-md px-4 py-3">
                  <span className="material-symbols-outlined text-outline text-[18px]">call</span>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="bg-transparent flex-1 outline-none font-body-md text-body-md text-on-surface"
                    placeholder="+91 XXXXXXXXXX"
                  />
                </div>
              </div>
            </div>

            {/* Booking summary */}
            <aside className="lg:sticky lg:top-24 h-fit bg-surface rounded-lg shadow-card p-6">
              <h2 className="font-headline-md text-[20px] font-semibold text-on-surface mb-4">
                Booking Summary
              </h2>
              <div className="flex justify-between items-center mb-4">
                <span className="font-body-md text-body-md text-on-surface-variant">
                  {type === 'night' ? 'Night Stay' : 'Day Stay'} (₹{perPersonPrice} × {guestCount} guest
                  {guestCount > 1 ? 's' : ''})
                </span>
                <span className="font-body-md text-body-md text-on-surface font-semibold">
                  ₹{totalStayAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <hr className="border-outline-variant/30 mb-4" />
              <div className="flex justify-between items-center mb-4">
                <span className="font-body-md text-body-md text-on-surface-variant">Total Stay Amount</span>
                <span className="font-body-md text-body-md text-on-surface font-semibold">
                  ₹{totalStayAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between items-center bg-secondary-container/40 rounded-md px-4 py-3 mb-4">
                <span className="font-body-md text-body-md text-primary font-semibold">
                  Advance Payment (Paid now)
                </span>
                <span className="font-body-md text-body-md text-primary font-semibold">
                  ₹{ADVANCE_PER_SLOT}
                </span>
              </div>
              <div className="flex justify-between items-center mb-1">
                <span className="font-body-md text-body-md text-on-surface font-semibold">
                  Remaining Amount
                </span>
                <span className="font-body-md text-body-md text-on-surface font-semibold">
                  ₹{remainingAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="font-label-sm text-label-sm text-on-surface-variant text-right mb-6">
                To be paid to host
              </p>

              {submitError && (
                <p className="font-body-md text-body-md text-error mb-4">{submitError}</p>
              )}

              <button
                onClick={handlePay}
                disabled={submitting}
                className="w-full bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Processing…' : `Pay ₹${ADVANCE_PER_SLOT} Advance`}
                {!submitting && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
              </button>
              <p className="text-center font-label-sm text-label-sm text-on-surface-variant mt-3">
                Secure payment via Razorpay. ₹{ADVANCE_PER_SLOT} advance is required to confirm your booking.
              </p>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
