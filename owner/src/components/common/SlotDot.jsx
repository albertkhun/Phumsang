// Signature detail: PhumdhiX sells a day slot and a night slot for every
// date. The dot's left half is the day, the right half is the night.
// Booked halves are filled in lake teal, blocked halves in grey, open
// halves stay empty.

const FILL = {
  booked: '#f97316',
  closed: '#d1d5db',
  available: '#ffffff',
};

const WORD = { booked: 'booked', closed: 'blocked', available: 'open' };

export default function SlotDot({ day = 'available', night = 'available', size = 12, className = '', label }) {
  const aria = label || `Day ${WORD[day] || day}, night ${WORD[night] || night}`;
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      role="img"
      aria-label={aria}
      className={`shrink-0 text-ink-900 ${className}`}
    >
      <title>{aria}</title>
      <path d="M6 0.75a5.25 5.25 0 0 0 0 10.5Z" fill={FILL[day] || FILL.available} />
      <path d="M6 0.75a5.25 5.25 0 0 1 0 10.5Z" fill={FILL[night] || FILL.available} />
      <circle cx="6" cy="6" r="5.25" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
      <path d="M6 0.75v10.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
    </svg>
  );
}

// For a booking: which of its periods it covers.
export function BookingSlotDot({ slots = [], size, className }) {
  const has = (p) => slots.some((s) => s.period === p);
  const day = has('day') ? 'booked' : 'available';
  const night = has('night') ? 'booked' : 'available';
  const label = has('day') && has('night') ? 'Day and night stay' : has('night') ? 'Night stay' : 'Day stay';
  return <SlotDot day={day} night={night} size={size} className={className} label={label} />;
}
