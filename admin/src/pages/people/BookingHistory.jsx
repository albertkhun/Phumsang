import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui';
import { inr, fmtDate, formatPhone, guestsText, titleCase } from '../../utils/format';

const statusTone = { confirmed: 'green', completed: 'ink', cancelled: 'red', pending_payment: 'amber', expired: 'ink' };

export default function BookingHistory({ bookings, showCustomer = false, title = 'Booking history', empty = 'No bookings yet.' }) {
  return (
    <section className="card p-5">
      <h2 className="font-semibold text-lg text-ink-900">{title}</h2>
      <div className="mt-2 divide-y divide-line">
        {bookings.length === 0 && <p className="py-4 text-sm text-ink-500">{empty}</p>}
        {bookings.map((b) => (
          <Link key={b._id} to={`/bookings/${encodeURIComponent(b.bookingId)}`} className="flex items-start justify-between gap-3 py-3 hover:bg-sand-50">
            <div className="min-w-0">
              <p className="text-sm font-mono font-medium text-ink-900">{b.bookingId}</p>
              <p className="truncate text-xs text-ink-700">
                {b.homestay?.title}
                {showCustomer && ` · ${b.guest?.fullName}${b.contactPhone ? ` (${formatPhone(b.contactPhone)})` : ''}`}
              </p>
              <p className="text-xs capitalize text-ink-500">{b.slots.map((s) => `${fmtDate(s.date, true)} ${s.period}`).join(', ')}{b.guestCount ? ` · ${guestsText(b.guestCount)}` : ''}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-semibold text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</p>
              <div className="flex justify-end gap-1">
                {b.source === 'offline' && <Badge tone="amber">Offline</Badge>}
                <Badge tone={statusTone[b.status]}>{titleCase(b.status)}</Badge>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
