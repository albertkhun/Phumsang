// Check-in / check-out times: 24-hour 'HH:mm' values in India time, the common
// ones from Settings or a homestay's own.

// "16:30" → "4:30 pm"
export const formatTime = (time) => {
  const [h, m] = String(time || '').split(':');
  if (!m) return '';
  return `${Number(h) % 12 || 12}:${m}\u00a0${Number(h) < 12 ? 'am' : 'pm'}`;
};

export const dayHours = (t) => `${formatTime(t.dayCheckIn)} – ${formatTime(t.dayCheckOut)}`;
export const nightHours = (t) => `${formatTime(t.nightCheckIn)} – ${formatTime(t.nightCheckOut)} next day`;

export const TIME_FIELDS = [
  { key: 'dayCheckIn', label: 'Day check-in' },
  { key: 'dayCheckOut', label: 'Day check-out' },
  { key: 'nightCheckIn', label: 'Night check-in' },
  { key: 'nightCheckOut', label: 'Night check-out (next day)' },
];

// Day and night guests can follow each other on the same date, so these
// times would put both at the homestay at once. Allowed, but worth saying.
export const overlapWarning = (t) => {
  const parts = [];
  if (t.nightCheckIn && t.dayCheckOut && t.nightCheckIn < t.dayCheckOut) parts.push('Night guests would arrive before the day guests leave.');
  if (t.nightCheckOut && t.dayCheckIn && t.nightCheckOut > t.dayCheckIn) parts.push("Day guests would arrive before the previous night's guests leave.");
  return parts.join(' ');
};
