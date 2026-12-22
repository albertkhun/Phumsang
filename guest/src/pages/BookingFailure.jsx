import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Logo from '../components/common/Logo';

const REASON_MESSAGES = {
  hash_mismatch: 'Payment verification failed. Your payment could not be verified.',
  amount_mismatch:
    'We received your payment but the amount did not match your booking, so it could not be confirmed. Your advance will be refunded to your original payment method.',
  slots_taken:
    'The selected slot was booked by someone else while your payment was in progress. Your advance will be refunded to your original payment method.',
  paid_after_expiry:
    'Your payment arrived after this booking had expired, so it could not be confirmed. Your advance will be refunded to your original payment method.',
  refund_due:
    'Your payment was received but this booking could not be confirmed. Your advance will be refunded to your original payment method.',
  pending:
    'Your bank is still processing the payment. If it goes through, your booking will be confirmed automatically — no need to pay again.',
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

  const cancelled = reason === 'userCancelled';
  // Money was taken (or may still be) — don't invite the guest to pay twice.
  const moneyHeld = ['amount_mismatch', 'slots_taken', 'paid_after_expiry', 'refund_due', 'pending'].includes(reason);

  const tryAgain = () => {
    let checkout = null;
    try {
      checkout = sessionStorage.getItem('phx:lastCheckout');
    } catch {
      /* storage unavailable */
    }
    navigate(checkout || '/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface antialiased">
      <header className="flex justify-center py-6">
        <Link to="/" aria-label="phumsang.in home" className="rounded-md">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-grow items-center justify-center px-margin-mobile pb-section-padding pt-6">
        <div className="w-full max-w-[540px] text-center">
          <span
            className={`mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full ${
              cancelled ? 'bg-surface-container text-on-surface-variant' : 'bg-error-container text-error'
            }`}
          >
            <span className="material-symbols-outlined text-[32px]">{cancelled ? 'undo' : 'error'}</span>
          </span>
          <p className={`eyebrow mb-3 justify-center ${cancelled || moneyHeld ? '' : '!text-error'}`}>
            {reason === 'pending' ? 'Payment processing' : moneyHeld ? 'Booking not confirmed' : `Payment ${cancelled ? 'cancelled' : 'unsuccessful'}`}
          </p>
          <h1 className="font-display-lg-mobile text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface md:text-[48px]">
            {reason === 'pending' ? 'Payment Processing' : moneyHeld ? 'Booking Not Confirmed' : `Payment ${cancelled ? 'Cancelled' : 'Failed'}`}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[16px] text-on-surface-variant">{message}</p>

          {bookingId && (
            <div className="card mx-auto mt-8 max-w-sm px-6 py-5">
              <p className="font-label-sm text-[10px] uppercase tracking-[0.16em] text-on-surface-variant">Booking reference</p>
              <p className="mt-1 font-mono text-[20px] font-semibold tracking-wider text-on-surface">#{bookingId}</p>
              <p className="mt-2 text-[13px] text-on-surface-variant">
                {moneyHeld
                  ? 'Keep this reference in case you need to contact us about your payment.'
                  : 'This booking was not confirmed and no slot is held. You can start a new booking below.'}
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {!moneyHeld && (
              <button type="button" onClick={tryAgain} className="btn-accent flex-1 py-3.5">
                <span className="material-symbols-outlined text-[18px]">refresh</span>
                Try again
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
