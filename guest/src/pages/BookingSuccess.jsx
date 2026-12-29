import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { CalendarDots, Check, DownloadSimple, MapPin, Moon, SignIn, SignOut, Sun, Users } from '@phosphor-icons/react';
import { getBookingById } from '../api/bookingApi';
import Logo from '../components/common/Logo';
import { EmptyState } from '../components/common/PageBits';
import BookingTicket, { BRAND_RED } from '../components/booking/BookingTicket';
import { cldUrl } from '../utils/image';
import { stayDateLabel, stayTypeLabel, guestsLabel } from '../utils/bookingTicket';
import { downloadTicketPdf, toDataUrl } from '../utils/ticketPdf';
import { formatTime } from '../utils/stayTimes';

const FALLBACK_PHOTO = '/loktak-lake-hero.jpg';

// A JPEG copy of the cover, cropped to the ticket's photo box. JPEG because
// the PDF export re-encodes it, and some browsers can't for AVIF/WebP.
function ticketPhotoUrl(url) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  return url.replace('/upload/', '/upload/f_jpg,q_85,c_fill,w_450,h_420/');
}

// Cover → data URL: the cropped JPEG first, then the original upload.
async function loadTicketPhoto(cover) {
  const cropped = ticketPhotoUrl(cover);
  return (await toDataUrl(cropped)) || (cropped !== cover ? await toDataUrl(cover) : null);
}

function Stat({ icon: Icon, label, value, note, first, weight = 'fill' }) {
  return (
    <div className={`min-w-0 ${first ? '' : 'border-l border-[#E5E7EB] pl-2.5'}`}>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.02em] text-[#6B7280]">
        <Icon size={17} weight={weight} color={BRAND_RED} className="shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-1 whitespace-nowrap pl-[4px] text-[14px] font-bold text-[#111827]">{value}</p>
      {note && <p className="whitespace-nowrap pl-[4px] text-[12.5px] text-[#4B5563]">{note}</p>}
    </div>
  );
}

export default function BookingSuccess() {
  const { bookingId } = useParams();
  // Added by the backend to the post-payment redirect; lets guests who booked
  // without an account open this page.
  const [searchParams] = useSearchParams();
  const access = searchParams.get('access');

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [qr, setQr] = useState('');
  // Homestay cover for the PDF ticket, as a data URL (see loadTicketPhoto).
  const [ticketPhoto, setTicketPhoto] = useState('');
  const ticketPhotoReady = useRef(Promise.resolve());
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const ticketRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    getBookingById(bookingId, access)
      .then((res) => !cancelled && setBooking(res.data))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [bookingId, access]);

  // QR for the host to scan at check-in: this page's own link (with its access
  // key) when we have it, otherwise just the booking ID.
  useEffect(() => {
    if (!booking) return undefined;
    let cancelled = false;
    const value = access
      ? `${window.location.origin}/booking/success/${encodeURIComponent(booking.bookingId)}?access=${encodeURIComponent(access)}`
      : booking.bookingId;
    QRCode.toDataURL(value, { width: 512, margin: 1, color: { dark: '#111827', light: '#ffffff' } })
      .then((data) => !cancelled && setQr(data))
      .catch(() => !cancelled && setQr(''));
    return () => {
      cancelled = true;
    };
  }, [booking, access]);

  // The ticket shows the homestay's cover photo, inlined as a data URL so the
  // PDF export can't be blocked by cross-origin rules. The lake photo is used
  // only when the homestay has no cover or it can't be loaded at all.
  useEffect(() => {
    if (!booking) return undefined;
    let cancelled = false;
    const cover = booking.homestay?.coverImage?.url;
    ticketPhotoReady.current = (cover ? loadTicketPhoto(cover) : Promise.resolve(null)).then((data) => {
      if (!cancelled) setTicketPhoto(data || FALLBACK_PHOTO);
    });
    return () => {
      cancelled = true;
    };
  }, [booking]);

  const handleDownload = async () => {
    if (!ticketRef.current || downloading) return;
    setDownloading(true);
    setDownloadError('');
    try {
      // Tapped before the cover finished loading: wait, then let React draw it.
      await ticketPhotoReady.current;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await downloadTicketPdf(ticketRef.current, booking.bookingId);
    } catch (err) {
      console.error('[ticket] PDF export failed', err);
      setDownloadError('Could not create the ticket. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F3EE] px-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <Logo size="lg" className="animate-pulse" />
          <p className="text-[18px] font-bold text-[#4B5563]">Loading your booking…</p>
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F3EE] px-6">
        <EmptyState tone="error" icon="receipt_long" title="Booking not found" text={error || 'Booking not found.'} actionLabel="Back to home" actionTo="/" />
      </div>
    );
  }

  const slot = booking.slots?.[0];
  const night = slot?.period === 'night';
  const cover = cldUrl(booking.homestay?.coverImage?.url, 200) || FALLBACK_PHOTO;
  const card = 'rounded-[22px] bg-white shadow-[0_4px_18px_rgba(17,24,39,0.06)]';

  return (
    <div className="min-h-screen bg-[#F6F3EE] font-body-md antialiased">
      <div className="mx-auto w-full max-w-[440px] pb-10">
        {/* Header */}
        <header className="rounded-b-[40px] px-6 pb-10 pt-12 text-center text-white" style={{ background: BRAND_RED }}>
          <span className="mx-auto flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white">
            <Check size={38} weight="bold" color={BRAND_RED} />
          </span>
          <h1 className="mt-5 text-[28px] font-bold leading-tight">Booking Confirmed!</h1>
          <p className="mt-1.5 text-[15px] text-white/80">Thanks for Choosing PHUMSANG</p>
        </header>

        <main className="space-y-4 px-4 pt-4">
          {/* Stay */}
          <section className={`${card} p-4`}>
            <div className="flex items-center gap-3.5">
              <img
                src={cover}
                alt=""
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(FALLBACK_PHOTO)) e.currentTarget.src = FALLBACK_PHOTO;
                }}
                className="h-[76px] w-[76px] shrink-0 rounded-[14px] object-cover"
              />
              <div className="min-w-0">
                <h2 className="text-[18px] font-bold leading-snug text-[#111827]">{booking.homestay?.title}</h2>
                {booking.homestay?.address && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#4B5563]">
                    <MapPin size={16} weight="fill" color={BRAND_RED} className="shrink-0" />
                    <span className="truncate">{booking.homestay.address}</span>
                  </p>
                )}
              </div>
            </div>
            <div className="my-3.5 h-px bg-[#E5E7EB]" />
            <div className="grid grid-cols-3 gap-2.5">
              <Stat first weight="regular" icon={CalendarDots} label="Stay date" value={stayDateLabel(slot?.date)} />
              <Stat icon={night ? Moon : Sun} label="Stay type" value={stayTypeLabel(slot?.period)} />
              <Stat icon={Users} label="Guests" value={guestsLabel(booking.guestCount)} />
            </div>
            {booking.stay && (
              <>
                <div className="my-3.5 h-px bg-[#E5E7EB]" />
                <div className="grid grid-cols-2 gap-2.5">
                  <Stat first icon={SignIn} label="Check-in" value={formatTime(booking.stay.checkInTime)} note={stayDateLabel(booking.stay.checkInDate)} />
                  <Stat icon={SignOut} label="Check-out" value={formatTime(booking.stay.checkOutTime)} note={stayDateLabel(booking.stay.checkOutDate)} />
                </div>
              </>
            )}
          </section>

          {/* QR + download */}
          <section className={`${card} px-5 pb-5 pt-6 text-center`}>
            {qr ? (
              <img src={qr} alt={`QR code for booking ${booking.bookingId}`} width="120" height="120" className="mx-auto h-[120px] w-[120px]" />
            ) : (
              <div className="mx-auto h-[120px] w-[120px] animate-pulse rounded-lg bg-[#F3F4F6]" />
            )}
            <p className="mt-3 text-[16px] font-bold text-[#111827]">Booking ID: {booking.bookingId}</p>
            <p className="mt-1 text-[12.5px] text-[#4B5563]">Download Ticket for Check-in &amp; Verification</p>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading || !qr}
              className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-full py-3.5 text-[15px] font-semibold text-white transition hover:opacity-95 disabled:opacity-70"
              style={{ background: BRAND_RED }}
            >
              <DownloadSimple size={20} weight="bold" />
              {downloading ? 'Preparing…' : 'Download Ticket'}
            </button>
            {downloadError && <p className="mt-2 text-[13px] text-[#B91C1C]" role="alert">{downloadError}</p>}
          </section>
        </main>
      </div>

      {/* Off-screen ticket used for the PDF export */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
        <BookingTicket ref={ticketRef} booking={booking} qr={qr} imageSrc={ticketPhoto} />
      </div>
    </div>
  );
}
