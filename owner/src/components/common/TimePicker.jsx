const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

// "16:30" → { hour: 4, minute: '30', half: 'pm' }
const split = (value) => {
  const [h, minute] = String(value || '').split(':');
  if (!minute) return { hour: '', minute: '', half: '' };
  return { hour: Number(h) % 12 || 12, minute, half: Number(h) < 12 ? 'am' : 'pm' };
};

const join = ({ hour, minute, half }) =>
  `${String((Number(hour) % 12) + (half === 'pm' ? 12 : 0)).padStart(2, '0')}:${minute}`;

// A time in 12-hour form with AM / PM on every device; <input type="time">
// follows the device's language and often shows 24 hours. Takes and gives
// 24-hour 'HH:mm'. id goes on the hour, for the field's label.
export default function TimePicker({ id, label, value, onChange }) {
  const time = split(value);
  // Starting from empty, the first choice fills in the rest.
  const change = (part) => onChange(join({ hour: time.hour || 12, minute: time.minute || '00', half: time.half || 'pm', ...part }));
  // Keep a saved time that is not on a five-minute step.
  const minutes = !time.minute || MINUTES.includes(time.minute) ? MINUTES : [...MINUTES, time.minute].sort();

  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label={label}>
      <select id={id} aria-label={`${label}, hour`} className="input px-3" value={time.hour} onChange={(e) => change({ hour: e.target.value })}>
        {!value && <option value="" disabled>--</option>}
        {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
      <select aria-label={`${label}, minutes`} className="input px-3" value={time.minute} onChange={(e) => change({ minute: e.target.value })}>
        {!value && <option value="" disabled>--</option>}
        {minutes.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <select aria-label={`${label}, AM or PM`} className="input px-3" value={time.half} onChange={(e) => change({ half: e.target.value })}>
        {!value && <option value="" disabled>--</option>}
        <option value="am">AM</option>
        <option value="pm">PM</option>
      </select>
    </div>
  );
}
