import { Status, Tag } from '../ui';
import { inr, fmtDate, formatPhone, guestsText, titleCase } from '../../utils/format';
import { BOOKING_STATUS, statusOf } from '../../utils/status';

// How a booking reads in every list: Bookings, Dashboard, a customer, an owner.

export const payable = (b) => b.totalAmount - (b.discountAmount || 0);

// "27 Dec 2026, day and night": one line per date, not per slot.
export const stayLines = (b) => {
  const byDate = new Map();
  b.slots.forEach((s) => byDate.set(s.date, [...(byDate.get(s.date) || []), s.period]));
  return [...byDate].map(([date, periods]) => `${fmtDate(date, true)}, ${periods.join(' and ')}`);
};

export const BookingStatus = ({ status }) => {
  const s = statusOf(BOOKING_STATUS, status);
  return <Status tone={s.tone}>{s.label}</Status>;
};

const OfflineTag = ({ b }) =>
  b.source === 'offline' ? <Tag>Offline{b.channel ? `, ${titleCase(b.channel).toLowerCase()}` : ''}</Tag> : null;

export const bookingColumns = {
  id: {
    key: 'id',
    header: 'Booking',
    render: (b) => (
      <>
        <p className="code">{b.bookingId}</p>
        {b.source === 'offline' && <p className="mt-0.5"><OfflineTag b={b} /></p>}
      </>
    ),
  },
  guest: {
    key: 'guest',
    header: 'Guest',
    render: (b) => (
      <>
        <p className="font-medium text-ink-900">{b.guest?.fullName}</p>
        <p className="sub whitespace-nowrap">{formatPhone(b.contactPhone)}</p>
      </>
    ),
  },
  homestay: {
    key: 'homestay',
    header: 'Homestay',
    render: (b) => (
      <>
        <p className="text-ink-900">{b.homestay?.title}</p>
        <p className="sub">{b.homestay?.owner?.fullName}</p>
      </>
    ),
  },
  stay: {
    key: 'stay',
    header: 'Stay',
    render: (b) => (
      <>
        {stayLines(b).map((line) => <p key={line} className="whitespace-nowrap">{line}</p>)}
        <p className="sub">{guestsText(b.guestCount)}</p>
      </>
    ),
  },
  total: {
    key: 'total',
    header: 'Total',
    num: true,
    render: (b) => (
      <>
        <p className="text-ink-900">{inr(payable(b))}</p>
        {b.discountAmount > 0 && <p className="sub">after {inr(b.discountAmount)} off</p>}
      </>
    ),
  },
  advance: { key: 'advance', header: 'Advance', num: true, render: (b) => inr(b.advanceAmount) },
  status: { key: 'status', header: 'Status', render: (b) => <BookingStatus status={b.status} /> },
};

// Phone row
export function BookingRow({ b, showHomestay = true }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-medium text-ink-900">{b.guest?.fullName}</p>
        <p className="shrink-0 font-medium text-ink-900">{inr(payable(b))}</p>
      </div>
      {showHomestay && <p className="truncate text-ink-700">{b.homestay?.title}</p>}
      <p className="text-ink-700">{stayLines(b).join('; ')}</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="whitespace-nowrap font-mono text-xs text-ink-500">{b.bookingId}</span>
          <OfflineTag b={b} />
        </span>
        <BookingStatus status={b.status} />
      </div>
    </>
  );
}
