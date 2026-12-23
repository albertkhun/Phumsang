// Labels shared by the booking success page and its PDF ticket.
import { LEGAL } from './legal';

// Contact row in the ticket footer.
export const TICKET_CONTACT = {
  instagram: '@phumsang.in',
  email: LEGAL.contactEmail,
  phone: '8837457008',
};

// Fixed English names: some locales give "Sept" or other spellings.
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-10-09" → "Fri, 9 Oct" (or "Fri, 9 Oct 2026" with { year: true })
export function stayDateLabel(dateStr, { year = false } = {}) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${year ? ` ${d.getFullYear()}` : ''}`;
}

export const stayTypeLabel = (period) => (period === 'night' ? 'Night Stay' : 'Day Stay');

// Success page (as its design): "10 Person"
export const guestsLabel = (count) => `${Number(count) || 0} Person`;

// Ticket: "1 Guest", "10 Guests"
export const guestCountLabel = (count) => {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? 'Guest' : 'Guests'}`;
};

export const bookingStatusLabel = (status) =>
  ({ confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' }[status] || 'Confirmed');
