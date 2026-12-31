export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// Money with paise when needed: 70.8 → ₹70.80, 500 → ₹500
export const inr2 = (n) => {
  const v = Number(n || 0);
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

export const fmtDate = (d, short = false) =>
  d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: short ? 'short' : 'long', year: 'numeric' }) : '';

export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

export const formatPhone = (phone) => {
  const local = String(phone || '').replace(/\D/g, '').slice(-10);
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : phone || '';
};

export const titleCase = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const timeAgo = (iso) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

// "1 guest", "3 guests"; '' when the owner didn't enter it (offline bookings).
export const guestsText = (count) => (count ? `${count} ${count === 1 ? 'guest' : 'guests'}` : '');

export const CHANNELS = [
  { value: 'phone', label: 'Phone call' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'other', label: 'Other' },
];

export const GUEST_SITE_URL = import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173';
if (import.meta.env.PROD && !import.meta.env.VITE_GUEST_SITE_URL) {
  // Share links and printed QR codes would point at localhost.
  console.warn('[config] VITE_GUEST_SITE_URL is not set — share links and QR codes will point to localhost.');
}

// 'YYYY-MM-DD' of a Date in the device's local timezone (India for owners).
// Never use toISOString() for this: it gives the UTC date, which is the
// previous day between midnight and 05:30 IST.
export const localDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayLocal = () => localDateStr(new Date());
// Public domain guests see. Listing links, share text and printed QR codes
// always use it in production builds, whatever VITE_GUEST_SITE_URL is set to
// (e.g. a *.vercel.app address); dev builds keep the local guest site.
export const PUBLIC_SITE_URL = import.meta.env.PROD ? 'https://phumsang.in' : GUEST_SITE_URL;
// phumsang.in/salam-cottage, or the id link while the API doesn't send a slug.
export const publicListingUrl = (homestay) =>
  `${PUBLIC_SITE_URL}/${homestay.slug || `homestays/${homestay._id}`}`;
