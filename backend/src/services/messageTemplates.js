// Central message templates (WhatsApp / SMS text, and the approval /
// rejection emails). Admins send WhatsApp/SMS manually from prefilled links;
// owners never get send buttons. Edit wording here only.
const env = require('../config/env');
const { computeBookingAmounts, summarizeStay } = require('../utils/bookingAmounts');
const { formatTime } = require('../utils/stayTimes');

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const fmtDate = (d) =>
  d
    ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '';

const slotLabel = (slots = []) =>
  slots.map((s) => `${fmtDate(s.date)} (${s.period === 'day' ? 'Day' : 'Night'})`).join(', ');

// "Kitchen use (offer): ₹0, normally ₹500" when the booking was quoted a
// discounted kitchen charge; null otherwise.
const kitchenOfferLine = (b) => {
  const k = b.kitchen;
  if (!k || k.charge === null || k.charge === undefined) return null;
  if (!(Number(k.charge) < Number(k.originalCharge))) return null;
  const price = Number(k.charge) === 0 ? 'Free' : inr(k.charge);
  return `Kitchen use (offer): ${price}, normally ${inr(k.originalCharge)}, payable at the homestay if used`;
};

// "Check-in: 15 December 2026, 4:30 pm", then the same for check-out.
const stayTimeLines = (b) =>
  b.stay
    ? [
        `Check-in: ${fmtDate(b.stay.checkInDate)}, ${formatTime(b.stay.checkInTime)}`,
        `Check-out: ${fmtDate(b.stay.checkOutDate)}, ${formatTime(b.stay.checkOutTime)}`,
      ]
    : [];

const lines = (arr) => arr.filter((l) => l !== null && l !== undefined && l !== false).join('\n');

// ── Booking templates (b = booking JSON with homestay + owner populated) ───

const bookingFacts = (b) => {
  const a = computeBookingAmounts(b, b.homestay);
  const stay = summarizeStay(b.slots);
  return {
    a,
    customer: (b.guest && b.guest.fullName) || b.guestName || 'Guest',
    phone: b.contactPhone || (b.guest && b.guest.phone) || '',
    homestayName: (b.homestay && b.homestay.title) || 'your homestay',
    owner: b.homestay && b.homestay.owner,
    date: stay.checkOut ? `${fmtDate(stay.checkIn)} to ${fmtDate(stay.checkOut)}` : fmtDate(stay.checkIn),
    slot: slotLabel(b.slots),
  };
};

const bookingConfirmationCustomer = (b) => {
  const f = bookingFacts(b);
  return lines([
    `Hi ${f.customer},`,
    `Your booking at ${f.homestayName} on Phumsang is confirmed!`,
    '',
    `Booking ID: ${b.bookingId}`,
    `Date: ${f.date}`,
    `Slot: ${f.slot}`,
    ...stayTimeLines(b),
    b.guestCount ? `Guests: ${b.guestCount}` : null,
    f.a.discountAmount > 0 ? `Coupon ${f.a.couponCode || ''}: −${inr(f.a.discountAmount)}`.replace('  ', ' ') : null,
    b.source === 'offline'
      ? `Advance received: ${inr(f.a.advancePaid)}`
      : `Advance paid: ${inr(f.a.advancePaid)}`,
    `Remaining amount: ${inr(f.a.remainingAmount)}, payable directly to the owner.`,
    kitchenOfferLine(b),
    '',
    'Thank you for booking with Phumsang!',
  ]);
};

const paymentConfirmationCustomer = (b) => {
  const f = bookingFacts(b);
  return lines([
    `Hi ${f.customer},`,
    `We have received your advance payment of ${inr(f.a.advancePaid)} for booking ${b.bookingId} at ${f.homestayName}.`,
    b.payment && b.payment.payuMihpayid ? `Payment reference: ${b.payment.payuMihpayid}` : null,
    `Remaining ${inr(f.a.remainingAmount)} is payable directly to the owner at the homestay.`,
    '',
    'Thank you for booking with Phumsang!',
  ]);
};

const ownerBookingAlert = (b) => {
  const f = bookingFacts(b);
  return lines([
    `Hello ${(f.owner && f.owner.fullName) || 'Partner'},`,
    'You have a new booking on Phumsang!',
    '',
    `Homestay: ${f.homestayName}`,
    `Guest: ${f.customer}`,
    f.phone ? `Guest phone: ${f.phone}` : null,
    `Date: ${f.date}`,
    `Slot: ${f.slot}`,
    ...stayTimeLines(b),
    b.guestCount ? `Guests: ${b.guestCount}` : null,
    `Advance payment: ${inr(f.a.advancePaid)}`,
    f.a.discountAmount > 0 ? `Coupon discount: ${inr(f.a.discountAmount)}` : null,
    `To collect from guest: ${inr(f.a.remainingAmount)}`,
    kitchenOfferLine(b),
    `Booking ID: ${b.bookingId}`,
    '',
    'Please check your Owner Portal for booking details.',
  ]);
};

const cancellationCustomer = (b) => {
  const f = bookingFacts(b);
  return lines([
    `Hi ${f.customer},`,
    `Your booking ${b.bookingId} at ${f.homestayName} (${f.date}) has been cancelled.`,
    b.source === 'online' && f.a.advancePaid > 0
      ? 'Our team will contact you about your advance payment.'
      : null,
    '',
    '— Phumsang',
  ]);
};

const cancellationOwner = (b) => {
  const f = bookingFacts(b);
  return lines([
    `Hello ${(f.owner && f.owner.fullName) || 'Partner'},`,
    `Booking ${b.bookingId} at ${f.homestayName} for ${f.customer} (${f.date}, ${f.slot}) has been cancelled.`,
    'The dates are open again on your calendar.',
    '',
    '— Phumsang',
  ]);
};

/**
 * Ready-to-send messages for a booking, by its status/source.
 * Each: { key, recipient: 'customer'|'owner', title, name, phone, text }
 */
const messagesForBooking = (b) => {
  const f = bookingFacts(b);
  const customer = { recipient: 'customer', name: f.customer, phone: f.phone };
  const owner = { recipient: 'owner', name: f.owner && f.owner.fullName, phone: f.owner && f.owner.phone };
  const out = [];

  if (b.status === 'cancelled') {
    out.push({ ...customer, key: 'cancellation_customer', title: 'Cancellation message', text: cancellationCustomer(b) });
    out.push({ ...owner, key: 'cancellation_owner', title: 'Cancellation alert', text: cancellationOwner(b) });
    return out;
  }
  if (b.status === 'confirmed' || b.status === 'completed') {
    out.push({ ...customer, key: 'booking_confirmation', title: 'Booking confirmation', text: bookingConfirmationCustomer(b) });
    if (b.source === 'online') {
      out.push({ ...customer, key: 'payment_confirmation', title: 'Payment confirmation', text: paymentConfirmationCustomer(b) });
      out.push({ ...owner, key: 'owner_booking_alert', title: 'Owner booking alert', text: ownerBookingAlert(b) });
    }
  }
  return out;
};

// ── Partner applications and owner onboarding ──────────────────────────────

const applicationReceived = (app) =>
  lines([
    `Hi ${app.fullName},`,
    `Thank you for applying to list ${app.homestayName} on Phumsang!`,
    'Our team will review your application and contact you soon for verification.',
    '',
    '— Phumsang',
  ]);

const applicationApproved = (app, inviteUrl) =>
  lines([
    `Hi ${app.fullName},`,
    `Great news: ${app.homestayName} has been approved as a Phumsang partner homestay!`,
    '',
    inviteUrl
      ? `Create your owner account here (link valid for 7 days, single use):\n${inviteUrl}`
      : 'We have emailed you a link to create your owner account.',
    '',
    'Welcome to Phumsang!',
  ]);

const applicationRejected = (app) =>
  lines([
    `Hi ${app.fullName},`,
    `Thank you for your interest in listing ${app.homestayName} on Phumsang.`,
    'After review, we are unable to approve the application at this time.',
    '',
    '— Phumsang',
  ]);

const ownerWelcome = (user) =>
  lines([
    `Hello ${user.fullName || 'Partner'},`,
    'Your Phumsang owner account is ready!',
    `Sign in to the Owner Portal to add your homestay, manage your calendar and bookings: ${env.ownerPortalUrl}`,
    '',
    'Welcome aboard!',
  ]);

/**
 * Messages for a partner application. `inviteUrl` is only available right
 * after approving / regenerating (the token itself is never stored).
 */
const messagesForApplication = (app, inviteUrl = null) => {
  const base = { recipient: 'applicant', name: app.fullName, phone: app.contactNumber };
  if (app.status === 'approved') {
    return [{ ...base, key: 'application_approved', title: 'Approval + account link', text: applicationApproved(app, inviteUrl) }];
  }
  if (app.status === 'rejected') {
    return [{ ...base, key: 'application_rejected', title: 'Application rejection', text: applicationRejected(app) }];
  }
  return [{ ...base, key: 'application_received', title: 'Application received', text: applicationReceived(app) }];
};

// ── Emails ─────────────────────────────────────────────────────────────────

const escapeHtml = (s) =>
  String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const emailLayout = (heading, bodyHtml) => `<!doctype html>
<html><body style="margin:0;background:#f2f4f4;font-family:Arial,Helvetica,sans-serif;color:#191c1d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td>
<p style="margin:0 0 16px;font-size:20px;font-weight:bold;font-style:italic;color:#00342b">Phumsang</p>
<h1 style="margin:0 0 16px;font-size:20px;color:#00342b">${heading}</h1>
${bodyHtml}
<p style="margin:24px 0 0;font-size:12px;color:#6f7975">Floating homestays on Loktak Lake · Phumsang</p>
</td></tr></table></td></tr></table></body></html>`;

const approvalEmail = (app, inviteUrl) => ({
  subject: `${app.homestayName} is approved — create your Phumsang owner account`,
  text: applicationApproved(app, inviteUrl),
  html: emailLayout(
    'Your homestay is approved!',
    `<p>Hi ${escapeHtml(app.fullName)},</p>
<p><strong>${escapeHtml(app.homestayName)}</strong> has been approved as a Phumsang partner homestay.</p>
<p>Create your owner account to add your listing and start receiving bookings:</p>
<p style="margin:24px 0"><a href="${escapeHtml(inviteUrl)}" style="background:#00342b;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">Create owner account</a></p>
<p style="font-size:13px;color:#3f4945">This link works once and expires in 7 days. If the button doesn't work, copy this address into your browser:<br><span style="word-break:break-all">${escapeHtml(inviteUrl)}</span></p>`
  ),
});

const rejectionEmail = (app) => ({
  subject: 'Your Phumsang partner application',
  text: applicationRejected(app),
  html: emailLayout(
    'About your application',
    `<p>Hi ${escapeHtml(app.fullName)},</p>
<p>Thank you for your interest in listing <strong>${escapeHtml(app.homestayName)}</strong> on Phumsang.</p>
<p>After review, we are unable to approve the application at this time.</p>`
  ),
});

module.exports = {
  messagesForBooking,
  messagesForApplication,
  ownerWelcome,
  approvalEmail,
  rejectionEmail,
};
