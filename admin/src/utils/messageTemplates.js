import { inr } from './format';

// Edit the wording here. Customer and owner messages are intentionally separate.

const fmtSlots = (slots = []) =>
  slots
    .map((s) => {
      const d = new Date(`${s.date}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return `${d} (${s.period === 'day' ? 'Day' : 'Night'})`;
    })
    .join(', ');

// Booking confirmed + advance paid → guest
export const customerMessage = (b) => {
  const a = b.amounts;
  return [
    `Hello ${b.guest?.fullName || 'Guest'},`,
    '',
    'Your booking is confirmed and your advance payment is received. ✅',
    '',
    `Booking ID: ${b.bookingId}`,
    `Homestay: ${b.homestay?.title}`,
    b.homestay?.address ? `Address: ${b.homestay.address}` : null,
    `Stay: ${fmtSlots(b.slots)}`,
    `Guests: ${b.guestCount}`,
    '',
    `Total booking amount: ${inr(a.totalAmount)}`,
    `Advance paid: ${inr(a.advancePaid)}`,
    `Balance to pay directly to the owner: ${inr(a.remainingAmount)}`,
    '',
    'Thank you for booking with StayLoktak!',
  ]
    .filter((l) => l !== null)
    .join('\n');
};

// New confirmed booking + what to collect → homestay owner
export const ownerMessage = (b) => {
  const a = b.amounts;
  const owner = b.homestay?.owner;
  return [
    `Hello ${owner?.fullName || 'Partner'},`,
    '',
    'You have a new confirmed booking on StayLoktak. ✅',
    '',
    `Booking ID: ${b.bookingId}`,
    `Homestay: ${b.homestay?.title}`,
    `Guest: ${b.guest?.fullName || 'Guest'} (${b.contactPhone || b.guest?.phone})`,
    `Stay: ${fmtSlots(b.slots)}`,
    `Guests: ${b.guestCount}`,
    '',
    `Total booking amount: ${inr(a.totalAmount)}`,
    `Advance already paid to StayLoktak: ${inr(a.advancePaid)}`,
    `Balance to collect from the guest: ${inr(a.remainingAmount)}`,
    '',
    'Please be ready to welcome the guest. Thank you!',
  ].join('\n');
};

// ── Link builders (nothing is sent automatically; these only open the app) ──
const toDigits = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d; // India default
};

export const whatsappLink = (phone, text) =>
  `https://wa.me/${toDigits(phone)}?text=${encodeURIComponent(text)}`;

// "?&body=" works on both Android and iOS.
export const smsLink = (phone, text) => `sms:+${toDigits(phone)}?&body=${encodeURIComponent(text)}`;