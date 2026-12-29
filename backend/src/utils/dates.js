// Calendar dates ('YYYY-MM-DD') in the business timezone. Phumsang runs on
// Loktak Lake, so "today" means today in India — not UTC, which is 5½ hours
// behind and would show yesterday between midnight and 05:30 IST.
const BUSINESS_TZ = 'Asia/Kolkata';

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

// 'YYYY-MM-DD' for an instant, in India.
const dateInBusinessTz = (when = new Date()) => fmt.format(when);

// A real calendar date in YYYY-MM-DD form (rejects e.g. 2026-02-31).
const isValidDate = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
};

const todayIST = () => dateInBusinessTz(new Date());

// Pure calendar arithmetic on 'YYYY-MM-DD' strings (timezone-free).
const addDays = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const dayOfWeek = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay(); // 0 = Sunday

// Sunday of the week containing dateStr.
const startOfWeek = (dateStr) => addDays(dateStr, -dayOfWeek(dateStr));

const startOfMonth = (dateStr) => `${dateStr.slice(0, 7)}-01`;

const endOfMonth = (dateStr) => {
  const d = new Date(`${startOfMonth(dateStr)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
};

module.exports = { BUSINESS_TZ, dateInBusinessTz, isValidDate, todayIST, addDays, startOfWeek, startOfMonth, endOfMonth };
