import { todayLocal } from '../../utils/format';

export const WEEKDAYS = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 0, short: 'Sun', long: 'Sunday' }, // weeks run Monday to Sunday here
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

const parts = (d) => ({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1, day: Number(d.slice(8, 10)) });

const joinAnd = (list) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);

// "12, 18 and 25 Dec", grouped by month; the year is added when it is not this year.
export function datesText(dates, maxShown = 8) {
  const sorted = [...(dates || [])].sort();
  const shown = sorted.slice(0, maxShown);
  const thisYear = Number(todayLocal().slice(0, 4));
  const groups = [];
  shown.forEach((d) => {
    const { y, m, day } = parts(d);
    const key = `${y}-${m}`;
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      g = { key, y, m, days: [] };
      groups.push(g);
    }
    g.days.push(day);
  });
  const text = groups
    .map((g) => `${joinAnd(g.days.map(String))} ${MONTHS[g.m]}${g.y !== thisYear ? ` ${g.y}` : ''}`)
    .join(', ');
  const more = sorted.length - shown.length;
  return more > 0 ? `${text} and ${more} more` : text;
}

export function dateLabel(d, withYear = true) {
  const { y, m, day } = parts(d);
  return `${day} ${MONTHS[m]}${withYear ? ` ${y}` : ''}`;
}

// "Monday to Friday", "Saturday and Sunday", "Mon, Wed and Fri"
export function weekdaysText(weekdays) {
  const set = new Set((weekdays || []).map(Number));
  if (set.size === 7) return 'every day';
  const ordered = WEEKDAYS.filter((w) => set.has(w.value));
  if (ordered.length === 0) return '';

  // A run of 3+ consecutive days (Monday-first) reads as "Monday to Friday".
  const idx = ordered.map((w) => WEEKDAYS.indexOf(w));
  const consecutive = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (ordered.length >= 3 && consecutive) return `${ordered[0].long} to ${ordered[ordered.length - 1].long}`;
  if (ordered.length <= 2) return joinAnd(ordered.map((w) => w.long));
  return joinAnd(ordered.map((w) => w.short));
}

// One-line description of when a discount applies.
export function scheduleText(d) {
  switch (d.scheduleType) {
    case 'dates':
      return datesText(d.dates);
    case 'range':
      return `${dateLabel(d.startDate, d.startDate.slice(0, 4) !== d.endDate.slice(0, 4))} – ${dateLabel(d.endDate)}`;
    case 'weekly': {
      const text = weekdaysText(d.weekdays);
      return text === 'every day' ? 'Every day of the week' : `Every ${text}, every week`;
    }
    case 'always':
      return 'Every day, until you turn it off';
    default:
      return '';
  }
}

export const SCHEDULE_OPTIONS = [
  { value: 'dates', label: 'Chosen dates' },
  { value: 'range', label: 'Date range' },
  { value: 'weekly', label: 'Weekdays' },
  { value: 'always', label: 'Every day' },
];

// A discount whose dates have all passed can no longer apply.
export function hasEnded(d, today = todayLocal()) {
  if (d.scheduleType === 'dates') return (d.dates || []).every((x) => x < today);
  if (d.scheduleType === 'range') return !!d.endDate && d.endDate < today;
  return false;
}

export const percentOff = (original, price) =>
  Number(original) > 0 && Number(price) > 0 ? Math.round(((original - price) / original) * 100) : 0;