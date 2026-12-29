// Check-in / check-out times, set by Phumsang admins and sent as 24-hour
// 'HH:mm' in India time. Owners can see them but not change them.

// "16:30" → "4:30 pm"
export const formatTime = (time) => {
  const [h, m] = String(time || '').split(':');
  if (!m) return '';
  return `${Number(h) % 12 || 12}:${m}\u00a0${Number(h) < 12 ? 'am' : 'pm'}`;
};

export const dayHours = (t) => `${formatTime(t.dayCheckIn)} – ${formatTime(t.dayCheckOut)}`;
export const nightHours = (t) => `${formatTime(t.nightCheckIn)} – ${formatTime(t.nightCheckOut)} next day`;
