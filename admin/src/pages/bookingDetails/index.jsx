import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getBookingDetails } from '../../api/adminApi';
import Loader from '../../components/common/Loader';
import { inr } from '../../utils/format';
import MessageComposer from '../../components/booking/MessageComposer';
import { customerMessage, ownerMessage } from '../../utils/messageTemplates';

const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <span className="text-sm text-ink-500">{label}</span>
    <span className="text-right text-sm font-medium text-ink-900">{children}</span>
  </div>
);

export default function BookingDetails() {
  const { bookingId } = useParams();
  const [b, setB] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setB(null);
    setError('');
    getBookingDetails(bookingId)
      .then((res) => setB(res.data))
      .catch((err) => setError(err.message));
  }, [bookingId]);

  return (
    <div className="px-5 py-6 md:px-10 md:py-8">
      <Link to="/bookings" className="text-sm text-lake-700">&larr; All bookings</Link>
      {error && <p className="mt-4 text-red-600">{error}</p>}
      {!b && !error && <Loader label="Loading booking..." />}
      {b && (
        <div className="mt-3 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-lake-600">{b.bookingId}</p>
          <h1 className="font-display text-2xl text-ink-900 md:text-3xl">{b.homestay?.title}</h1>

          <div className="card mt-5 divide-y divide-ink-500/10 px-5">
            <Row label="Customer">{b.guest?.fullName || 'Guest'}</Row>
            <Row label="Phone">{b.contactPhone || b.guest?.phone}</Row>
            <Row label="Guests">{b.guestCount}</Row>
            <Row label="Status"><span className="capitalize">{b.status.replace('_', ' ')}</span></Row>
            <Row label="Payment"><span className="capitalize">{b.payment?.status}</span></Row>
            <Row label="Slots">
              {b.slots.map((s) => (
                <span key={`${s.date}-${s.period}`} className="block capitalize">{s.date} &middot; {s.period}</span>
              ))}
            </Row>
          </div>

          <div className="card mt-4 divide-y divide-ink-500/10 px-5">
            <Row label="Total booking amount">{inr(b.amounts.totalAmount)}</Row>
            <Row label="Advance paid (online)">{inr(b.amounts.advancePaid)}</Row>
            <Row label="Remaining, payable to owner">{inr(b.amounts.remainingAmount)}</Row>
          </div>

          <h2 className="mt-8 font-display text-xl text-ink-900">Send messages</h2>
          <p className="text-sm text-ink-500">Nothing is sent automatically. You review, then send from WhatsApp or SMS.</p>
          <div className="mt-3 flex flex-col gap-4">
            <MessageComposer
              title="Message to customer"
              name={b.guest?.fullName}
              phone={b.contactPhone || b.guest?.phone}
              template={customerMessage(b)}
            />
            <MessageComposer
              title="Message to homestay owner"
              name={b.homestay?.owner?.fullName}
              phone={b.homestay?.owner?.phone}
              template={ownerMessage(b)}
            />
          </div>
        </div>
      )}
    </div>
  );
}