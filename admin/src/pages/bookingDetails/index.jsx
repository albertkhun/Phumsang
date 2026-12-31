import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getBookingDetails } from '../../api/adminApi';
import MessageComposer from '../../components/booking/MessageComposer';
import { SourceBadge } from '../../components/notifications/BookingAlertSummary';
import { Badge, BackLink, Notice } from '../../components/ui';
import { inr, inr2, fmtDate, fmtDateTime, formatPhone, titleCase } from '../../utils/format';
import { formatTime } from '../../utils/stayTimes';
import { PageSkeleton } from '../../components/common/Skeleton';

const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <span className="text-sm text-ink-500">{label}</span>
    <span className="text-right text-sm font-medium text-ink-900">{children}</span>
  </div>
);

const payoutTone = { pending: 'amber', paid: 'green' };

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

  const a = b?.amounts;
  const offline = b?.source === 'offline';

  return (
    <div className="page">
      <BackLink to="/bookings">All bookings</BackLink>
      {error && <div className="mt-4"><Notice tone="red">{error}</Notice></div>}
      {!b && !error && <PageSkeleton />}
      {b && (
        <div className="mt-3 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="meta text-ink-700">{b.bookingId}</p>
              <SourceBadge source={b.source} />
              {b.channel && <Badge tone="amber">{titleCase(b.channel)}</Badge>}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-900 md:text-[28px]">{b.homestay?.title}</h1>

            <div className="card mt-5 divide-y divide-line px-5">
              <Row label="Customer">
                {b.guest?.fullName || b.guestName || 'Guest'}
                {b.isGuestBooking && <span className="block text-xs font-normal text-ink-500">No Phumsang account</span>}
              </Row>
              <Row label="Phone">{formatPhone(b.contactPhone || b.guest?.phone) || '—'}</Row>
              {b.guest?.email && <Row label="Email">{b.guest.email}</Row>}
              <Row label="Owner">
                {b.homestay?.owner ? (
                  <Link className="text-lake-700" to={`/owners/${b.homestay.owner._id}`}>
                    {b.homestay.owner.fullName}
                  </Link>
                ) : '—'}
                {b.homestay?.owner?.phone && <span className="block text-xs font-normal text-ink-500">{formatPhone(b.homestay.owner.phone)}</span>}
              </Row>
              <Row label="Stay type">{b.stayType}</Row>
              <Row label="Check-in">{b.stay ? `${fmtDate(b.stay.checkInDate)}, ${formatTime(b.stay.checkInTime)}` : fmtDate(b.checkIn)}</Row>
              <Row label="Check-out">
                {b.stay
                  ? `${fmtDate(b.stay.checkOutDate)}, ${formatTime(b.stay.checkOutTime)}`
                  : b.checkOut ? fmtDate(b.checkOut) : 'Same day (day stay)'}
              </Row>
              <Row label="Guests">{b.guestCount || '—'}</Row>
              <Row label="Slots">
                {b.slots.map((s) => (
                  <span key={`${s.date}-${s.period}`} className="block capitalize">{s.date} &middot; {s.period}</span>
                ))}
              </Row>
              <Row label="Status"><span className="capitalize">{titleCase(b.status)}</span></Row>
              <Row label="Payment">{b.payment?.status === 'offline' ? 'Collected by owner' : titleCase(b.payment?.status)}</Row>
              {b.payment?.payuTxnId && <Row label="PayU transaction">{b.payment.payuTxnId}</Row>}
              {b.payment?.payuMihpayid && <Row label="PayU reference">{b.payment.payuMihpayid}{b.payment.payuMode ? ` · ${b.payment.payuMode}` : ''}</Row>}
              <Row label={offline ? 'Entered by owner' : 'Confirmed'}>{fmtDateTime(b.confirmedAt || b.createdAt)}</Row>
            </div>

            <div className="card mt-4 divide-y divide-line px-5">
              <Row label="Total booking amount">{inr(a.totalAmount)}</Row>
              {a.discountAmount > 0 && (
                <Row label={`Coupon ${a.couponCode || ''}`}>
                  −{inr(a.discountAmount)}
                  <span className="block text-xs font-normal text-ink-500">
                    funded by {a.discountFundedBy === 'platform' ? 'Phumsang' : 'owner'} · off the at-homestay balance
                  </span>
                </Row>
              )}
              <Row label={offline ? 'Advance (received by owner)' : 'Advance paid (online via Phumsang)'}>{inr(a.advancePaid)}</Row>
              <Row label="Remaining, payable to owner">{inr(a.remainingAmount)}</Row>
            </div>

            {!offline && b.payment?.status === 'paid' && (
              <div className="card mt-4 divide-y divide-line px-5">
                <Row label="Platform fee (incl. GST)">{inr2(a.platformFee)}</Row>
                <Row label="Owner payout (Phumsang → owner)">{inr2(a.ownerPayout)}</Row>
                <Row label="Payout status">
                  <Badge tone={payoutTone[b.payout?.status] || 'ink'}>{titleCase(b.payout?.status)}</Badge>
                  {b.payout?.status === 'paid' && (
                    <span className="block text-xs font-normal text-ink-500">
                      {titleCase(b.payout.method)} · {fmtDateTime(b.payout.paidAt)}{b.payout.reference ? ` · ${b.payout.reference}` : ''}
                    </span>
                  )}
                </Row>
                <div className="py-2.5 text-right">
                  <Link to={`/payments?q=${encodeURIComponent(b.bookingId)}`} className="text-sm font-medium text-lake-700">
                    Manage payout →
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div>
            <h2 className="font-semibold text-xl text-ink-900">Send messages</h2>
            <p className="text-sm text-ink-500">Nothing is sent automatically. Review, then send from WhatsApp or SMS.</p>
            <div className="mt-3 flex flex-col gap-4">
              {b.messages.length === 0 && <p className="text-sm text-ink-500">No messages for a booking in this state.</p>}
              {b.messages.map((m) => (
                <MessageComposer
                  key={m.key}
                  title={`${m.title} → ${m.recipient === 'owner' ? 'owner' : 'customer'}`}
                  name={m.name}
                  phone={m.phone}
                  template={m.text}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
