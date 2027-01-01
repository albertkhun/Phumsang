import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCustomerBookings } from '../../api/ownerApi';
import PageHeader from '../../components/common/PageHeader';
import Status from '../../components/common/Status';
import Icon from '../../components/common/Icon';
import { BookingSlotDot } from '../../components/common/SlotDot';
import { inr, formatPhone, guestsText, titleCase } from '../../utils/format';
import { bookingStatusTone, bookingStatusLabel, slotRange, slotSummary } from '../bookings/bookingDisplay';
import { PageSkeleton } from '../../components/common/Skeleton';

export default function CustomerDetails() {
  const { key } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getCustomerBookings(key)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message));
  }, [key]);

  if (error) return <p className="page text-sm text-red-600">{error}</p>;
  if (!data) return <div className="page"><PageSkeleton /></div>;
  const { customer, bookings } = data;
  const live = bookings.filter((b) => ['confirmed', 'completed'].includes(b.status));

  const stats = [
    ['Bookings', live.length],
    ['Cancelled', bookings.filter((b) => b.status === 'cancelled').length],
    ['Booking value', inr(live.reduce((s, b) => s + b.totalAmount - (b.discountAmount || 0), 0))],
  ];

  return (
    <div className="page">
      <PageHeader
        back={{ to: '/customers', label: 'Customers' }}
        title={customer.fullName}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <a href={`tel:${customer.phone}`} className="link tap font-mono font-normal">
              {formatPhone(customer.phone)}
            </a>
            <span>{customer.hasAccount ? 'Phumsang account' : 'Booked without an account'}</span>
          </span>
        }
      />

      <section
        aria-label="Summary"
        className="mt-6 grid max-w-2xl grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-soft"
      >
        {stats.map(([k, v]) => (
          <div key={k} className="bg-white p-4">
            <p className="text-xs text-ink-500">{k}</p>
            <p className="mt-2 text-xl font-medium leading-none text-ink-900">{v}</p>
          </div>
        ))}
      </section>

      <h2 className="mt-8 text-base font-medium text-ink-900">Booking history</h2>
      <ul className="card mt-3 divide-y divide-line overflow-hidden">
        {bookings.map((b) => (
          <li key={b._id}>
            <Link
              to={`/bookings/${b._id}`}
              className="flex items-start justify-between gap-4 px-4 py-4 transition-colors hover:bg-sand-50 md:px-5"
            >
              <div className="flex min-w-0 gap-3">
                <BookingSlotDot slots={b.slots} size={14} className="mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900">{b.homestay?.title}</p>
                  <p className="mt-0.5 text-sm text-ink-700">
                    {[slotRange(b.slots), slotSummary(b.slots), guestsText(b.guestCount)].filter(Boolean).join(' · ')}
                  </p>
                  <p className="meta mt-1">
                    {b.bookingId}
                    {b.source === 'offline' ? ` · Offline${b.channel ? `, ${titleCase(b.channel)}` : ''}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <Status tone={bookingStatusTone[b.status]}>{bookingStatusLabel[b.status]}</Status>
                <p className="text-sm font-medium text-ink-900">{inr(b.totalAmount - (b.discountAmount || 0))}</p>
              </div>
            </Link>
          </li>
        ))}
        {bookings.length === 0 && (
          <li className="flex items-center gap-2 px-5 py-6 text-sm text-ink-500">
            <Icon name="info" /> No bookings yet
          </li>
        )}
      </ul>
    </div>
  );
}
