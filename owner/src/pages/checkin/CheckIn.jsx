import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { checkInBooking } from '../../api/ownerApi';
import { amountToCollect, formatDate, guestsText, inr, slotRange, slotSummary } from '../bookings/bookingDisplay';
import { fmtDateTime, formatPhone } from '../../utils/format';

// The guest's ticket QR holds either their booking page link
// (…/booking/success/<bookingId>?access=…) or just the booking ID.
export function bookingIdFromScan(text) {
  const raw = String(text || '').trim();
  const match = raw.match(/\/booking\/success\/([^/?#\s]+)/i);
  if (match) {
    try {
      return decodeURIComponent(match[1]).toUpperCase();
    } catch {
      return match[1].toUpperCase();
    }
  }
  return raw.toUpperCase();
}

const RESULT_STYLE = {
  checked_in: { box: 'border-emerald-200 bg-emerald-50', icon: 'check_circle', iconClass: 'text-emerald-600' },
  already_completed: { box: 'border-line bg-sand-50', icon: 'info', iconClass: 'text-ink-500' },
  too_early: { box: 'border-accent-400/40 bg-accent-50', icon: 'schedule', iconClass: 'text-accent-400' },
  error: { box: 'border-red-200 bg-red-50', icon: 'error', iconClass: 'text-red-600' },
};

function resultTitle(result) {
  switch (result.kind) {
    case 'checked_in':
      return 'Checked in · stay completed';
    case 'already_completed':
      return result.booking?.checkedInAt
        ? `Already checked in on ${fmtDateTime(result.booking.checkedInAt)}`
        : 'This stay is already completed';
    case 'too_early':
      return `Check-in opens on ${formatDate(result.opensOn)}`;
    default:
      return result.message;
  }
}

function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-ink-900">{children}</dd>
    </div>
  );
}

function ResultPanel({ result, onReset }) {
  const style = RESULT_STYLE[result.kind] || RESULT_STYLE.error;
  const { booking } = result;
  const toCollect = booking ? amountToCollect(booking) : null;

  return (
    <section className={`rounded-xl border p-5 md:p-6 ${style.box}`} aria-live="polite">
      <div className="flex items-start gap-3">
        <Icon name={style.icon} size={26} className={style.iconClass} />
        <div className="min-w-0">
          <h2 className="text-base font-medium text-ink-900">{resultTitle(result)}</h2>
          {booking && <p className="mt-0.5 font-mono text-sm text-ink-500">{booking.bookingId}</p>}
        </div>
      </div>

      {booking && (
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-3">
          <Detail label="Guest">{booking.guest?.fullName || booking.guestName || 'Guest'}</Detail>
          <Detail label="Phone">{formatPhone(booking.guest?.phone || booking.contactPhone) || '—'}</Detail>
          <Detail label="Homestay">{booking.homestay?.title || '—'}</Detail>
          <Detail label="Dates">{slotRange(booking.slots)}</Detail>
          <Detail label="Stay">{[slotSummary(booking.slots), guestsText(booking.guestCount)].filter(Boolean).join(' · ')}</Detail>
          {toCollect != null && <Detail label="Collect at homestay">{inr(toCollect)}</Detail>}
        </dl>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onReset} className="btn-primary">
          <Icon name="qr_code_scanner" />
          Check another
        </button>
        {booking && (
          <Link to={`/bookings/${booking._id}`} className="btn-secondary">
            View booking
          </Link>
        )}
      </div>
    </section>
  );
}

export default function CheckIn() {
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const handledRef = useRef(false);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);

  const stopScanner = useCallback(() => {
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => stopScanner, [stopScanner]);

  const runCheck = useCallback(async (rawId) => {
    const id = bookingIdFromScan(rawId);
    if (!id) return;
    setBookingId(id);
    setChecking(true);
    setResult(null);
    try {
      const res = await checkInBooking(id);
      const { result: kind, booking, opensOn } = res.data;
      setResult({ kind, booking, opensOn });
    } catch (err) {
      setResult({ kind: 'error', message: err.message || 'Could not check this booking.' });
    } finally {
      setChecking(false);
    }
  }, []);

  const startScanner = async () => {
    setCameraError('');
    setResult(null);
    handledRef.current = false;
    setScanning(true);
    try {
      const { default: QrScanner } = await import('qr-scanner');
      if (!(await QrScanner.hasCamera())) throw new Error('no-camera');
      const scanner = new QrScanner(
        videoRef.current,
        (scan) => {
          if (handledRef.current) return;
          handledRef.current = true;
          stopScanner();
          runCheck(scan.data);
        },
        {
          preferredCamera: 'environment',
          returnDetailedScanResult: true,
          maxScansPerSecond: 10,
          // Read the whole frame (the default reads only the middle 2/3), so a
          // ticket held close to the camera still scans.
          calculateScanRegion: (video) => {
            const size = Math.min(video.videoWidth, video.videoHeight);
            const scaled = Math.min(size, 720);
            return {
              x: (video.videoWidth - size) / 2,
              y: (video.videoHeight - size) / 2,
              width: size,
              height: size,
              downScaledWidth: scaled,
              downScaledHeight: scaled,
            };
          },
        }
      );
      scannerRef.current = scanner;
      await scanner.start();
    } catch (err) {
      stopScanner();
      const denied = err?.name === 'NotAllowedError' || /permission|denied/i.test(String(err?.message || err));
      setCameraError(
        err?.message === 'no-camera'
          ? 'No camera found on this device. Enter the booking ID below instead.'
          : denied
            ? 'Camera access was blocked. Allow the camera in your browser settings, or enter the booking ID below.'
            : 'Could not start the camera. Enter the booking ID below instead.'
      );
    }
  };

  const reset = () => {
    setResult(null);
    setBookingId('');
    startScanner();
  };

  const submit = (e) => {
    e.preventDefault();
    stopScanner();
    runCheck(bookingId);
  };

  return (
    <div className="page">
      <PageHeader
        back={{ to: '/dashboard', label: 'Dashboard' }}
        title="Check in a guest"
        description="Scan the QR code on the guest's ticket, or enter their booking ID. Checking in completes the stay."
      />

      <div className="mt-6 grid max-w-2xl grid-cols-1 gap-6">
        {result ? (
          <ResultPanel result={result} onReset={reset} />
        ) : (
          <section className="card p-5 md:p-6">
            <h2 className="text-base font-medium text-ink-900">Scan ticket QR</h2>
            <div
              className={`relative mx-auto mt-4 aspect-square w-full max-w-[340px] overflow-hidden rounded-xl bg-ink-900 ${scanning ? '' : 'hidden'}`}
            >
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-[14%] rounded-2xl border-2 border-white/90 shadow-[0_0_0_999px_rgba(17,24,39,0.35)]" />
            </div>

            {scanning ? (
              <div className="mt-4 flex flex-col items-center gap-3 text-center">
                <p className="text-sm text-ink-500">Point the camera at the QR code on the guest&apos;s ticket</p>
                <button type="button" onClick={stopScanner} className="btn-secondary">
                  Stop camera
                </button>
              </div>
            ) : (
              <button type="button" onClick={startScanner} disabled={checking} className="btn-primary mt-4 w-full justify-center py-3">
                <Icon name="qr_code_scanner" />
                Scan QR code
              </button>
            )}
            {cameraError && <p className="mt-3 text-sm text-red-600" role="alert">{cameraError}</p>}
          </section>
        )}

        {!result && (
          <form onSubmit={submit} className="card p-5 md:p-6">
            <label htmlFor="booking-id" className="field-label">
              Or enter booking ID
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="booking-id"
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value.toUpperCase())}
                placeholder="e.g. PHS261223482"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="input min-w-0 flex-1 font-mono uppercase"
              />
              <button type="submit" disabled={checking || !bookingId.trim()} className="btn-primary shrink-0">
                {checking ? 'Checking…' : 'Check'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
