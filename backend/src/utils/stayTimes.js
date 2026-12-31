// Check-in and check-out times. Four 'HH:mm' (24-hour, India time) values:
//   day stay   → dayCheckIn to dayCheckOut on the same day
//   night stay → nightCheckIn to nightCheckOut the next day
//
// Admins set the common ones for every homestay (settings.stayTimes). A
// homestay can have its own (homestay.stayTimes, null = the common ones), set
// by its owner or an admin. A booking keeps a copy of the times it was made
// with.
const DEFAULT_STAY_TIMES = Object.freeze({
  dayCheckIn: '11:30',
  dayCheckOut: '16:30',
  nightCheckIn: '16:30',
  nightCheckOut: '11:30',
});

const LABELS = {
  dayCheckIn: 'Day stay check-in',
  dayCheckOut: 'Day stay check-out',
  nightCheckIn: 'Night stay check-in',
  nightCheckOut: 'Night stay check-out',
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Checks times sent by an admin or owner. Returns just the four values, or throws a
// 422 that says what to fix.
const parseStayTimes = (input) => {
  const fail = (message) => {
    throw Object.assign(new Error(message), { statusCode: 422 });
  };
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Enter all four check-in and check-out times.');
  const times = {};
  Object.keys(LABELS).forEach((key) => {
    if (typeof input[key] !== 'string' || !TIME.test(input[key])) fail(`${LABELS[key]} must be a valid time.`);
    times[key] = input[key];
  });
  if (times.dayCheckOut <= times.dayCheckIn) fail('Day stay check-out must be later than its check-in.');
  return times;
};

// Times from the homestay form, where they arrive as JSON text next to the
// photos. The common times are stored as null, so a homestay that uses them
// keeps following them when an admin changes them.
const parseOwnStayTimes = (input, settings) => {
  let value = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      value = null; // refused by parseStayTimes
    }
  }
  const times = parseStayTimes(value);
  const common = resolveStayTimes(null, settings);
  return Object.keys(LABELS).every((key) => times[key] === common[key]) ? null : times;
};

// A homestay's own times, else the common ones.
const resolveStayTimes = (homestay, settings) =>
  (homestay && homestay.stayTimes) || (settings && settings.stayTimes) || DEFAULT_STAY_TIMES;

const bySlotOrder = (a, b) => (a.date === b.date ? (a.period === 'day' ? -1 : 1) : a.date < b.date ? -1 : 1);

const nextDay = (dateStr) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

// When a booking starts and ends: from its first slot's check-in to its last
// slot's check-out. null without slots.
const stayWindow = (slots, times) => {
  if (!slots || slots.length === 0) return null;
  const sorted = [...slots].sort(bySlotOrder);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const endsAtNight = last.period === 'night';
  return {
    checkInDate: first.date,
    checkInTime: first.period === 'night' ? times.nightCheckIn : times.dayCheckIn,
    checkOutDate: endsAtNight ? nextDay(last.date) : last.date,
    checkOutTime: endsAtNight ? times.nightCheckOut : times.dayCheckOut,
  };
};

// '16:30' → '4:30 pm'
const formatTime = (time) => {
  const [h, m] = String(time).split(':');
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'am' : 'pm'}`;
};

// Online booking of a slot closes this long before its check-in. The last
// open minute is exactly one hour before: check-in 16:30 can be booked at
// 15:30 and not at 15:31. Owners can still add walk-in bookings.
const BOOKING_CUTOFF_MINUTES = 60;
const MINUTE_MS = 60 * 1000;

// The last minute a slot can be booked online, as whole minutes since 1970.
// Check-in times are India time (UTC+05:30, no daylight saving).
const lastBookableMinute = ({ date, period }, times) => {
  const checkIn = period === 'night' ? times.nightCheckIn : times.dayCheckIn;
  return Date.parse(`${date}T${checkIn}:00+05:30`) / MINUTE_MS - BOOKING_CUTOFF_MINUTES;
};

const isBookingClosed = (slot, times, now = Date.now()) => Math.floor(now / MINUTE_MS) > lastBookableMinute(slot, times);

// When a slot's online booking closes, as India time: '3:30 pm'.
const bookingClosesAt = (slot, times) => {
  const ist = new Date((lastBookableMinute(slot, times) + 330) * MINUTE_MS);
  return formatTime(ist.toISOString().slice(11, 16));
};

module.exports = {
  DEFAULT_STAY_TIMES,
  BOOKING_CUTOFF_MINUTES,
  parseStayTimes,
  parseOwnStayTimes,
  resolveStayTimes,
  stayWindow,
  formatTime,
  isBookingClosed,
  bookingClosesAt,
};
