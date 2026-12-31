// Check-in / check-out times. Set by Phumsang or the owner, sent by the API as
// 24-hour 'HH:mm' in India time. A night stay checks out the next day.

// "16:30" → "4:30 pm" (with a non-breaking space, so it never splits)
export function formatTime(time) {
  const [h, m] = String(time || '').split(':');
  if (!m) return '';
  return `${Number(h) % 12 || 12}:${m}\u00a0${Number(h) < 12 ? 'am' : 'pm'}`;
}

const nextDay = (dateStr) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

// When one stay starts and ends, in the same shape as a booking's `stay`.
// null when the homestay came without times.
export function stayWindow(times, date, period) {
  if (!times) return null;
  const night = period === 'night';
  return {
    checkInDate: date,
    checkInTime: night ? times.nightCheckIn : times.dayCheckIn,
    checkOutDate: night && date ? nextDay(date) : date,
    checkOutTime: night ? times.nightCheckOut : times.dayCheckOut,
  };
}
