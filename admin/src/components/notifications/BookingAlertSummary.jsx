import { inr, fmtDate, fmtDateTime, formatPhone, guestsText } from '../../utils/format';
import { Tag } from '../ui';

// Where a confirmed booking came from. Online is the norm, so only offline
// bookings carry a tag.
export function SourceTag({ source }) {
  return source === 'offline' ? <Tag>Offline</Tag> : null;
}

// Stay line: "Night Stay, 15 Dec 2026 to 16 Dec 2026, 2 guests"
export const stayLine = (d, short = true) => {
  if (!d.checkIn) return null;
  const dates = d.checkOut ? `${fmtDate(d.checkIn, short)} to ${fmtDate(d.checkOut, short)}` : fmtDate(d.checkIn, short);
  return [d.stayType, dates, guestsText(d.guestCount)].filter(Boolean).join(', ');
};

/**
 * Everything an admin needs about a confirmed booking, from the
 * notification's data snapshot.
 *   compact → bell dropdown / toast
 *   full    → notifications page
 */
export default function BookingAlertSummary({ d, compact = false }) {
  const offline = d.source === 'offline';
  return (
    <div className="mt-0.5 text-sm text-ink-700">
      <p>
        {d.customerName} at {d.homestayName}
      </p>
      {stayLine(d) && <p className="sub">{stayLine(d)}</p>}
      <p className="sub">
        {inr(d.totalAmount)} total, {inr(d.advancePaid)} advance{offline && ' to owner'}, {inr(d.remainingAmount)} to pay at the homestay
      </p>
      {!compact && (
        <p className="sub">
          <span className="font-mono">{d.bookingId}</span>
          {d.phone && <span className="ml-3">{formatPhone(d.phone)}</span>}
          {d.confirmedAt && <span className="ml-3">{offline ? 'Entered by owner' : 'Payment verified'} {fmtDateTime(d.confirmedAt)}</span>}
        </p>
      )}
    </div>
  );
}
