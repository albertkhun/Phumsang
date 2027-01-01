import { Link, useParams } from 'react-router-dom';
import useOwnerBookingById from './useOwnerBookingById';
import PageHeader, { BackLink } from '../../components/common/PageHeader';
import Status from '../../components/common/Status';
import SlotDot from '../../components/common/SlotDot';
import {
  formatDate,
  bookingStatusTone,
  bookingStatusLabel,
  paymentStatusTone,
  paymentStatusLabel,
  inr,
  amountToCollect,
} from './bookingDisplay';
import { inr2, fmtDateTime, titleCase } from '../../utils/format';
import { formatTime } from '../../utils/stayTimes';
import { PageSkeleton } from '../../components/common/Skeleton';

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="mt-1 text-sm text-ink-900">{children}</dd>
    </div>
  );
}

function Row({ label, children, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="text-sm text-ink-700">{label}</span>
      <span className={`text-right text-sm ${strong ? 'font-medium text-ink-900' : 'text-ink-900'}`}>{children}</span>
    </div>
  );
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const { booking, loading, error } = useOwnerBookingById(id);

  if (loading) return <div className="page"><PageSkeleton /></div>;

  if (!booking) {
    return (
      <div className="page">
        <BackLink to="/bookings">Bookings</BackLink>
        <p className="mt-4 text-sm text-ink-700">{error || 'Booking not found.'}</p>
      </div>
    );
  }

  const homestay = booking.homestay || {};
  // Kitchen charge quoted at booking time (discount included) when recorded;
  // older and manual bookings use the homestay's current charge.
  const kitchen = booking.kitchen && booking.kitchen.charge != null ? booking.kitchen : null;
  const kitchenCharge = kitchen ? Number(kitchen.charge) : Number(homestay.kitchenCharge) || 0;
  const kitchenOffer = kitchen && Number(kitchen.charge) < Number(kitchen.originalCharge);
  const hasKitchenCharge = kitchen ? Number(kitchen.originalCharge) > 0 : homestay.kitchenCharge > 0;
  const hasBoatCharge = homestay.boatPickupCharge > 0;
  const initials = (booking.guest?.fullName || booking.guest?.phone || '?').charAt(0).toUpperCase();
  const toCollect = amountToCollect(booking);
  const periods = Array.from(new Set(booking.slots.map((s) => s.period)));

  return (
    <div className="page">
      <PageHeader
        back={{ to: '/bookings', label: 'Bookings' }}
        title={booking.guest?.fullName || booking.guest?.phone || 'Booking'}
        aside={<Status tone={bookingStatusTone[booking.status]}>{bookingStatusLabel[booking.status]}</Status>}
        description={
          <span className="font-mono">
            {booking.bookingId} · booked{' '}
            {new Date(booking.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            {booking.checkedInAt && <> · checked in {fmtDateTime(booking.checkedInAt)}</>}
          </span>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <section className="card p-5 md:p-6">
            <h2 className="text-base font-medium text-ink-900">Stay</h2>

            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3">
              <Field label="Homestay">
                <Link to={`/homestays/${homestay._id}`} className="link font-normal">
                  {homestay.title || '—'}
                </Link>
              </Field>
              <Field label="Stay type">
                <span className="capitalize">{periods.length ? periods.join(' + ') : '—'}</span>
              </Field>
              <Field label="Guests">{booking.guestCount || '—'}</Field>
              {booking.stay && (
                <>
                  <Field label="Check-in">{formatDate(booking.stay.checkInDate)}, {formatTime(booking.stay.checkInTime)}</Field>
                  <Field label="Check-out">{formatDate(booking.stay.checkOutDate)}, {formatTime(booking.stay.checkOutTime)}</Field>
                </>
              )}
            </dl>

            <div className="mt-6 border-t border-line pt-5">
              <p className="text-xs text-ink-500">Dates booked</p>
              <ul className="mt-2 divide-y divide-line">
                {booking.slots.map((s) => (
                  <li key={`${s.date}-${s.period}`} className="flex items-center gap-3 py-2 text-sm text-ink-900">
                    <SlotDot
                      day={s.period === 'day' ? 'booked' : 'available'}
                      night={s.period === 'night' ? 'booked' : 'available'}
                      label={`${s.period} slot`}
                    />
                    <span className="flex-1">{formatDate(s.date)}</span>
                    <span className="text-ink-500 capitalize">{s.period}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="card p-5 md:p-6">
            <h2 className="text-base font-medium text-ink-900">Guest</h2>
            <div className="mt-4 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lake-50 text-sm font-medium text-lake-800">
                {initials}
              </span>
              <div>
                <p className="text-sm font-medium text-ink-900">{booking.guest?.fullName || 'Guest'}</p>
                <p className="text-xs text-ink-500">Primary guest</p>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5">
              <Field label="Phone">
                {booking.contactPhone || booking.guest?.phone ? (
                  <a href={`tel:${booking.contactPhone || booking.guest?.phone}`} className="link tap font-mono font-normal">
                    {booking.contactPhone || booking.guest?.phone}
                  </a>
                ) : (
                  '—'
                )}
              </Field>
              <Field label="Booked via">
                {booking.source === 'offline' ? `Offline${booking.channel ? ` · ${titleCase(booking.channel)}` : ''}` : 'Phumsang (online)'}
              </Field>
            </dl>
          </section>

          {(hasKitchenCharge || hasBoatCharge) && (
            <section className="card p-5 md:p-6">
              <h2 className="text-base font-medium text-ink-900">Additional charges</h2>
              <p className="mt-1 text-sm text-ink-500">Paid directly at the homestay, not part of the advance</p>
              <div className="mt-3 divide-y divide-line">
                {hasKitchenCharge && (
                  <Row label={kitchenOffer ? 'Kitchen use (offer price)' : 'Kitchen use'}>
                    {kitchenOffer && <span className="mr-2 text-ink-500 line-through">{inr2(kitchen.originalCharge)}</span>}
                    {kitchenOffer && kitchenCharge === 0 ? 'Free' : inr2(kitchenCharge)}
                  </Row>
                )}
                {hasBoatCharge && <Row label="Boat pickup and drop">{inr2(homestay.boatPickupCharge)}</Row>}
              </div>
            </section>
          )}
        </div>

        <aside className="card h-fit p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-medium text-ink-900">Payment</h2>
            <Status tone={paymentStatusTone[booking.payment?.status] || 'amber'}>
              {paymentStatusLabel(booking.payment?.status || 'pending')}
            </Status>
          </div>

          {booking.source === 'offline' && <p className="mt-1 text-sm text-ink-500">Offline booking entered by you</p>}

          <div className="mt-4 divide-y divide-line border-t border-line">
            {booking.totalAmount != null && <Row label="Total booking amount">{inr(booking.totalAmount)}</Row>}
            <Row label={booking.source === 'offline' ? 'Advance received' : 'Advance paid online'}>
              {inr(booking.advanceAmount)}
            </Row>
            {booking.discountAmount > 0 && (
              <Row
                label={`Coupon ${booking.coupon?.code || ''} (${booking.coupon?.fundedBy === 'platform' ? 'Phumsang funded' : 'you fund'})`}
              >
                −{inr(booking.discountAmount)}
              </Row>
            )}
          </div>

          {toCollect != null && (
            <div className="mt-4 rounded-lg bg-sand-100 px-4 py-3">
              <p className="text-xs text-ink-500">To collect from guest</p>
              <p className="mt-1 text-2xl font-medium leading-none text-ink-900">{inr(toCollect)}</p>
            </div>
          )}

          {booking.payout && booking.payout.status !== 'not_applicable' && (
            <div className="mt-4 rounded-lg border border-line px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-ink-700">Payout from Phumsang</span>
                <span className="text-sm font-medium text-ink-900">{inr2(booking.payout.amount)}</span>
              </div>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Advance {inr(booking.advanceAmount)} − platform fee {inr2((booking.platformFee || 0) + (booking.platformFeeGst || 0))}
                {booking.coupon?.fundedBy === 'platform' && booking.discountAmount > 0
                  ? ` + coupon ${inr(booking.discountAmount)} (Phumsang funded)`
                  : ''}
              </p>
              <div className="mt-2">
                <Status wrap tone={booking.payout.status === 'paid' ? 'good' : 'amber'}>
                  {booking.payout.status === 'paid'
                    ? `Sent ${fmtDateTime(booking.payout.paidAt)} · ${titleCase(booking.payout.method)}${
                        booking.payout.reference ? ` · ${booking.payout.reference}` : ''
                      }`
                    : 'Pending, Phumsang will transfer this to you'}
                </Status>
              </div>
            </div>
          )}

          {booking.payment?.payuMihpayid && (
            <p className="meta mt-4 break-all">PayU ref {booking.payment.payuMihpayid}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
