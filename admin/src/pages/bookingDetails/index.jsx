import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getBookingDetails } from '../../api/adminApi';
import MessageComposer from '../../components/booking/MessageComposer';
import { BookingStatus, stayLines } from '../../components/booking/bookingColumns';
import { Page, Section, Facts, Tally, Status, Tag, Notice } from '../../components/ui';
import { inr, inr2, fmtDate, fmtDateTime, formatPhone, guestsText, titleCase } from '../../utils/format';
import { PAYMENT_STATUS, statusOf } from '../../utils/status';
import { formatTime } from '../../utils/stayTimes';
import { CardSkeleton } from '../../components/common/Skeleton';

const back = { to: '/bookings', label: 'All bookings' };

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

  if (!b) return <Page title={bookingId} back={back}>{error ? <Notice tone="bad">{error}</Notice> : <CardSkeleton />}</Page>;

  const a = b.amounts;
  const offline = b.source === 'offline';
  const owner = b.homestay?.owner;
  const payment = statusOf(PAYMENT_STATUS, b.payment?.status);
  const paidOnline = !offline && b.payment?.status === 'paid';
  const payoutSent = b.payout?.status === 'paid';

  return (
    <Page
      back={back}
      title={<span className="font-mono text-xl tracking-normal">{b.bookingId}</span>}
      aside={
        <>
          <BookingStatus status={b.status} />
          {offline && <Tag>Offline{b.channel ? `, ${titleCase(b.channel).toLowerCase()}` : ''}</Tag>}
        </>
      }
      subtitle={`${offline ? 'Entered by owner' : 'Confirmed'} ${fmtDateTime(b.confirmedAt || b.createdAt)}`}
    >
      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid grid-cols-1 content-start items-start gap-4 md:gap-5 lg:grid-cols-2">
          <Section title="Stay">
            <Facts
              items={[
                ['Homestay', b.homestay?._id ? <Link className="link" to={`/homestays/${b.homestay._id}`}>{b.homestay.title}</Link> : b.homestay?.title],
                ['Type', b.stayType],
                ['Check-in', b.stay ? `${fmtDate(b.stay.checkInDate)}, ${formatTime(b.stay.checkInTime)}` : fmtDate(b.checkIn)],
                ['Check-out', b.stay ? `${fmtDate(b.stay.checkOutDate)}, ${formatTime(b.stay.checkOutTime)}` : b.checkOut ? fmtDate(b.checkOut) : 'Same day (day stay)'],
                ['Slots', stayLines(b).map((line) => <span key={line} className="block">{line}</span>)],
                ['Guests', guestsText(b.guestCount) || 'Not entered'],
              ]}
            />
          </Section>

          <Section title="People">
            <Facts
              items={[
                ['Guest', <>
                  {b.guest?.fullName || b.guestName || 'Guest'}
                  {b.isGuestBooking && <span className="sub block">Booked without an account</span>}
                </>],
                ['Phone', formatPhone(b.contactPhone || b.guest?.phone) || 'None'],
                b.guest?.email && ['Email', b.guest.email],
                ['Owner', owner ? <Link className="link" to={`/owners/${owner._id}`}>{owner.fullName}</Link> : 'None'],
                owner?.phone && ['Owner phone', formatPhone(owner.phone)],
              ]}
            />
          </Section>

          <Section title="Bill">
            <Tally
              rows={[
                { label: 'Booking total', value: inr(a.totalAmount) },
                a.discountAmount > 0 && {
                  label: `Coupon ${a.couponCode || ''}`,
                  note: `Paid for by ${a.discountFundedBy === 'platform' ? 'Phumsang' : 'the owner'}, taken off the balance`,
                  value: `−${inr(a.discountAmount)}`,
                },
                { label: offline ? 'Advance, received by owner' : 'Advance, paid online', value: `−${inr(a.advancePaid)}` },
                { label: 'To pay at the homestay', value: inr(a.remainingAmount), total: true },
              ]}
            />
          </Section>

          <Section
            title="Payment"
            actions={paidOnline && <Link to={`/payments?q=${encodeURIComponent(b.bookingId)}`} className="link">Manage payout</Link>}
          >
            <Facts
              items={[
                ['Advance', <Status key="s" tone={payment.tone}>{payment.label}</Status>],
                b.payment?.payuTxnId && ['PayU transaction', <span key="t" className="code">{b.payment.payuTxnId}</span>],
                b.payment?.payuMihpayid && ['PayU reference', <><span className="code">{b.payment.payuMihpayid}</span>{b.payment.payuMode ? ` ${b.payment.payuMode}` : ''}</>],
                paidOnline && ['Platform fee', `${inr2(a.platformFee)} incl. GST`],
                paidOnline && ['Owner payout', <>
                  {inr2(a.ownerPayout)} <Status tone={payoutSent ? 'ok' : 'warn'}>{payoutSent ? 'Sent' : titleCase(b.payout?.status)}</Status>
                  {payoutSent && (
                    <span className="sub block">
                      {titleCase(b.payout.method)}, {fmtDateTime(b.payout.paidAt)}{b.payout.reference ? `, ref ${b.payout.reference}` : ''}
                    </span>
                  )}
                </>],
              ]}
            />
          </Section>
        </div>

        <Section title="Messages" note="Nothing is sent automatically. Check the text, open it in WhatsApp or SMS, and press Send there.">
          <div className="mt-1 flex flex-col gap-6">
            {b.messages.length === 0 && <p className="text-ink-500">No messages for a booking in this state.</p>}
            {b.messages.map((m) => (
              <MessageComposer
                key={m.key}
                title={`${m.title} (${m.recipient === 'owner' ? 'owner' : 'guest'})`}
                name={m.name}
                phone={m.phone}
                template={m.text}
              />
            ))}
          </div>
        </Section>
      </div>
    </Page>
  );
}
