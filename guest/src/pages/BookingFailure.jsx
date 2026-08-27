import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

const REASON_MESSAGES = {
  hash_mismatch: 'Payment verification failed. Your payment could not be verified.',
  amount_mismatch: 'Payment amount mismatch. Please contact support.',
  slots_taken: 'The selected slot was booked by someone else while your payment was in progress.',
  txnid_mismatch: 'Transaction reference mismatch. Please contact support.',
  booking_not_found: 'Booking not found.',
  missing_booking: 'Booking reference is missing.',
  invalid_status: 'Booking is in an unexpected state. Please contact support.',
  failure: 'Your payment was declined by the bank or payment gateway.',
  userCancelled: 'You cancelled the payment.',
  failed: 'Your payment failed. Please try again.',
};

export default function BookingFailure() {
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const reason = searchParams.get('reason') || 'failed';
  const message = REASON_MESSAGES[reason] || REASON_MESSAGES.failed;

  return (
    <div className="bg-background text-on-surface font-body-md min-h-screen flex flex-col antialiased relative overflow-x-hidden">
      <div className="absolute inset-0 z-0 pointer-events-none opacity-30">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-error-container rounded-full blur-[120px] opacity-20" />
      </div>

      <main className="flex-grow flex items-center justify-center p-margin-mobile md:p-gutter z-10 py-section-padding">
        <div className="w-full max-w-[560px] bg-surface/80 backdrop-blur-md shadow-card rounded-lg p-6 md:p-10 border border-outline-variant/30">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-error-container/20 rounded-full mb-6">
              <span className="material-symbols-outlined filled text-[48px] text-error">cancel</span>
            </div>
            <h1 className="font-display-lg-mobile text-display-lg-mobile md:font-headline-lg md:text-headline-lg text-error mb-2">
              Payment {reason === 'userCancelled' ? 'Cancelled' : 'Failed'}
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant">{message}</p>
          </div>

          {bookingId && (
            <div className="bg-surface-container-low rounded p-4 mb-8 text-center">
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                Booking Reference
              </span>
              <p className="font-headline-md text-headline-md text-on-surface mt-1">#{bookingId}</p>
              <p className="text-sm text-on-surface-variant mt-1">
                Your booking is saved. You can retry payment from your bookings page.
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={() => navigate(-1)}
              className="flex-1 bg-primary text-on-primary py-4 px-6 rounded-full font-label-sm text-label-sm uppercase tracking-wider hover:bg-primary/90 transition-all duration-300 flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Try Again
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex-1 border-2 border-outline text-on-surface py-4 px-6 rounded-full font-label-sm text-label-sm uppercase tracking-wider hover:bg-surface-container-low transition-all duration-300 flex items-center justify-center gap-2"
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
