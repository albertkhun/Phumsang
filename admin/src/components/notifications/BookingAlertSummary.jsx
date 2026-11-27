import { inr, fmtDate, fmtDateTime, formatPhone } from '../../utils/format';

// Badge telling admins where a confirmed booking came from.
export function SourceBadge({ source }) {
  const offline = source === 'offline';
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        offline ? 'bg-amber-100 text-amber-800' : 'bg-lake-100 text-lake-700'
      }`}
    >
      {offline ? 'Offline booking' : 'Online · PayU'}
    </span>
  );
}

// Stay line: "Night Stay · 15 Dec 2026 → 16 Dec 2026 · 2 guests"
export const stayLine = (d, short = true) => {
  if (!d.checkIn) return null;
  const dates = d.checkOut ? `${fmtDate(d.checkIn, short)} → ${fmtDate(d.checkOut, short)}` : fmtDate(d.checkIn, short);
  const guests = d.guestCount ? `${d.guestCount} guest${d.guestCount === 1 ? '' : 's'}` : null;
  return [d.stayType, dates, guests].filter(Boolean).join(' · ');
};

/**
 * Everything an admin needs about a confirmed booking, from the
 * notification's data snapshot.
 *   compact → bell dropdown / toast
 *   full    → notifications page
 */
export default function BookingAlertSummary({ d, compact = false }) {
  const offline = d.source === 'offline';
  const advanceLabel = offline ? 'Advance (to owner)' : 'Advance paid';

  return (
    <div className="mt-1 text-xs text-ink-700">
      <p>
        <span className="font-medium text-ink-900">{d.customerName}</span> &middot; {formatPhone(d.phone)}
      </p>
      <p>
        {d.homestayName} &middot; <span className="font-semibold text-lake-700">{d.bookingId}</span>
      </p>
      {stayLine(d) && <p className="mt-0.5">{stayLine(d)}</p>}

      {compact ? (
        <p className="mt-0.5">
          Total <span className="font-semibold">{inr(d.totalAmount)}</span> &middot; {offline ? 'Advance' : 'Paid'}{' '}
          {inr(d.advancePaid)} &middot; Owner {inr(d.remainingAmount)}
        </p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-white p-2 text-center ring-1 ring-ink-500/10">
            <div>
              <p className="text-[10px] uppercase text-ink-500">Total booking</p>
              <p className="font-semibold">{inr(d.totalAmount)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-ink-500">{advanceLabel}</p>
              <p className="font-semibold text-green-700">{inr(d.advancePaid)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-ink-500">Pay to owner</p>
              <p className="font-semibold text-amber-700">{inr(d.remainingAmount)}</p>
            </div>
          </div>
          {d.confirmedAt && (
            <p className="mt-1.5 text-[11px] text-ink-500">
              {offline ? 'Entered by owner' : 'Payment verified'} {fmtDateTime(d.confirmedAt)}
            </p>
          )}
        </>
      )}
    </div>
  );
}
