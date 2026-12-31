export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export const timeAgo = (iso) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

// 'YYYY-MM-DD' → '15 December 2026' (or '15 Dec 2026' when short)
export const fmtDate = (d, short = false) =>
  d
    ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: short ? 'short' : 'long',
        year: 'numeric',
      })
    : '';

// ISO timestamp → '21 Nov 2026, 6:30 pm'
export const fmtDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

// '+919876543210' → '+91 98765 43210'
export const formatPhone = (phone) => {
  const local = String(phone || '').replace(/\D/g, '').slice(-10);
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : phone || '';
};

// "1 guest", "3 guests"; '' when the owner didn't enter it (offline bookings).
export const guestsText = (count) => (count ? `${count} ${count === 1 ? 'guest' : 'guests'}` : '');

// '2026-11-22T10:00:00Z' → '22 Nov 2026'
export const fmtShortDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// For <input type="datetime-local">: ISO → 'YYYY-MM-DDTHH:mm' in local time.
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Money with paise when needed: 70.8 → ₹70.80, 500 → ₹500
export const inr2 = (n) => {
  const v = Number(n || 0);
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

export const titleCase = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// 'YYYY-MM-DD' of a Date in the device's local timezone (India).
// Never use toISOString() for this: it gives the UTC date, which is the
// previous day between midnight and 05:30 IST.
export const localDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayLocal = () => localDateStr(new Date());
