import { forwardRef } from 'react';
import { CalendarDots, Check, EnvelopeSimple, InstagramLogo, MapPin, Moon, Phone, SignIn, SignOut, Sun, Users } from '@phosphor-icons/react';
import { TICKET_CONTACT, bookingStatusLabel, guestCountLabel, stayDateLabel, stayTypeLabel } from '../../utils/bookingTicket';
import { formatTime } from '../../utils/stayTimes';

// Landscape check-in ticket, drawn at a fixed 1000px width and exported to
// PDF by utils/ticketPdf.js. Plain inline styles (no theme tokens) so it
// rasterises the same everywhere. Colours: the app's brand red.
export const BRAND_RED = '#D71A27';
const RED_DARK = '#A8121C';
const RED_SOFT = '#FDE8EA';
const INK = '#111827';
const MUTED = '#4B5563';
const LABEL = '#6B7280';
const RULE = '#D1D5DB';
// System sans (Helvetica / Roboto / Arial): crisp and narrow enough for the
// footer row on every device.
const FONT = 'Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif';

const STATUS_STYLE = {
  cancelled: { bg: '#F3F4F6', dot: '#6B7280', text: '#374151' },
  default: { bg: RED_SOFT, dot: BRAND_RED, text: RED_DARK },
};

// Current IDs (PHS261223482) fit at 23px; older long ones
// (PHUMSANG-HS21112026N7QX) shrink to stay on one line in the QR column.
const idFontSize = (id = '') => Math.min(23, Math.floor(250 / (Math.max(id.length, 1) * 0.66)));

function Stat({ icon: Icon, label, value, first, indent, width }) {
  return (
    <div
      style={{
        flex: width ? `0 0 ${width}px` : 1,
        minWidth: 0,
        paddingLeft: first ? 0 : 26,
        borderLeft: first ? 'none' : `1.5px solid ${RULE}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Icon size={32} weight="fill" color={BRAND_RED} style={{ flexShrink: 0 }} />
        <span style={{ fontSize: 17, letterSpacing: '0.02em', textTransform: 'uppercase', color: LABEL }}>{label}</span>
      </div>
      <div style={{ marginTop: 8, paddingLeft: indent, fontSize: 23, fontWeight: 700, color: INK, whiteSpace: 'nowrap' }}>{value}</div>
    </div>
  );
}

function Contact({ icon: Icon, children }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        marginLeft: 16,
        paddingLeft: 16,
        borderLeft: `1.5px solid ${RULE}`,
        height: 40,
        whiteSpace: 'nowrap',
      }}
    >
      <Icon size={24} weight="fill" color={BRAND_RED} style={{ flexShrink: 0 }} />
      <span style={{ fontSize: 13.5, color: INK }}>{children}</span>
    </div>
  );
}

// "Fri, 9 Oct, 4:30 pm"
const stayMoment = (date, time) => `${stayDateLabel(date)}, ${formatTime(time)}`;

const BookingTicket = forwardRef(function BookingTicket({ booking, qr, imageSrc }, ref) {
  const slot = booking.slots?.[0];
  const night = slot?.period === 'night';
  const status = STATUS_STYLE[booking.status] || STATUS_STYLE.default;

  return (
    <div
      ref={ref}
      style={{
        width: 1000,
        boxSizing: 'border-box',
        padding: '14px 28px 14px',
        background: '#FFFFFF',
        fontFamily: FONT,
        color: INK,
      }}
    >
      {/* Header: logo + status */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <img src="/logo.png" alt="Phumsang" style={{ height: 84, width: 'auto', display: 'block', marginLeft: 2 }} />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            background: status.bg,
            borderRadius: 999,
            padding: '9px 28px 9px 12px',
            marginRight: 8,
          }}
        >
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              background: status.dot,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Check size={22} weight="bold" color="#FFFFFF" />
          </span>
          <span style={{ fontSize: 24, fontWeight: 700, color: status.text }}>{bookingStatusLabel(booking.status)}</span>
        </div>
      </div>

      <div style={{ height: 1.5, background: BRAND_RED, marginTop: 10 }} />

      {/* Booking details | QR */}
      <div style={{ display: 'flex', alignItems: 'stretch', marginTop: 14 }}>
        <div style={{ flex: 1, minWidth: 0, paddingLeft: 18, paddingTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
            {imageSrc ? (
              <img
                src={imageSrc}
                alt=""
                style={{ width: 154, height: 143, objectFit: 'cover', borderRadius: 12, display: 'block', flexShrink: 0 }}
              />
            ) : (
              <div style={{ width: 154, height: 143, borderRadius: 12, background: '#E5E7EB', flexShrink: 0 }} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.15, color: INK }}>{booking.homestay?.title}</div>
              {booking.homestay?.address && (
                <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12, fontSize: 23, color: MUTED }}>
                  <MapPin size={30} weight="fill" color={BRAND_RED} style={{ flexShrink: 0 }} />
                  <span>{booking.homestay.address}</span>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', marginTop: 22, paddingRight: 8 }}>
            <Stat first width={226} indent={18} icon={CalendarDots} label="Stay date" value={stayDateLabel(slot?.date, { year: true })} />
            <Stat width={236} indent={48} icon={night ? Moon : Sun} label="Stay type" value={stayTypeLabel(slot?.period)} />
            <Stat indent={44} icon={Users} label="Guests" value={guestCountLabel(booking.guestCount)} />
          </div>

          {booking.stay && (
            <div style={{ display: 'flex', marginTop: 16, paddingTop: 16, marginRight: 8, borderTop: `1.5px solid ${RULE}` }}>
              <Stat first width={300} indent={46} icon={SignIn} label="Check-in" value={stayMoment(booking.stay.checkInDate, booking.stay.checkInTime)} />
              <Stat indent={46} icon={SignOut} label="Check-out" value={stayMoment(booking.stay.checkOutDate, booking.stay.checkOutTime)} />
            </div>
          )}
        </div>

        <div style={{ width: 1.5, background: RULE, margin: '0 0 0 20px' }} />

        <div style={{ width: 272, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingLeft: 12 }}>
          {qr && <img src={qr} alt="" style={{ width: 190, height: 190, display: 'block' }} />}
          <div style={{ marginTop: 2, fontSize: 16, color: LABEL }}>Booking ID</div>
          <div style={{ marginTop: 2, fontSize: idFontSize(booking.bookingId), fontWeight: 700, letterSpacing: '0.01em', color: INK, whiteSpace: 'nowrap' }}>
            {booking.bookingId}
          </div>
          <div
            style={{
              marginTop: 8,
              width: 250,
              boxSizing: 'border-box',
              background: RED_SOFT,
              borderRadius: 14,
              padding: '6px 14px',
              fontSize: 16,
              lineHeight: 1.3,
              color: RED_DARK,
            }}
          >
            Present this QR code to
            <br />
            the owner at check-in.
          </div>
        </div>
      </div>

      <div style={{ height: 1.5, background: BRAND_RED, marginTop: 12 }} />

      {/* Footer: thanks + contacts */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 21, fontWeight: 700, color: INK }}>Thank you for choosing PHUMSANG!</div>
          <div style={{ marginTop: 4, fontSize: 13.5, color: MUTED }}>We look forward to welcoming you. Book your next stay with us.</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <Contact icon={InstagramLogo}>{TICKET_CONTACT.instagram}</Contact>
          <Contact icon={EnvelopeSimple}>{TICKET_CONTACT.email}</Contact>
          <Contact icon={Phone}>{TICKET_CONTACT.phone}</Contact>
        </div>
      </div>
    </div>
  );
});

export default BookingTicket;
