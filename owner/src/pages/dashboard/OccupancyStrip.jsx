import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getOwnerCalendar } from '../../api/ownerApi';
import useIsMobile from '../../hooks/useIsMobile';
import SlotDot from '../../components/common/SlotDot';
import { localDateStr } from '../../utils/format';

const nextDays = (count) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
};

const HALF = {
  booked: 'bg-lake-500',
  closed: 'slot-closed',
  available: 'bg-white',
};

function Half({ status, side }) {
  return (
    <span
      className={`h-full flex-1 ${HALF[status] || HALF.available} ${side === 'day' ? 'border-r border-line' : ''}`}
      aria-hidden="true"
    />
  );
}

// The next 14 days (7 on phones), one row per homestay. Each date is split
// into its day slot (left) and night slot (right), like the calendar.
// Slot list(s) from the server → { [homestayId]: { [date]: slot } }.
const indexSlots = (entries) => {
  const map = {};
  entries.forEach(([homestayId, slots]) => {
    const byDate = {};
    (slots || []).forEach((s) => {
      byDate[s.date] = s;
    });
    map[homestayId] = byDate;
  });
  return map;
};

// occupancy: the slots sent with the dashboard ({ [homestayId]: slots[] }).
// Without it (an older backend), each homestay's calendar is fetched here.
export default function OccupancyStrip({ homestays, occupancy }) {
  const isMobile = useIsMobile();
  const days = useMemo(() => nextDays(isMobile ? 7 : 14), [isMobile]);
  const from = localDateStr(days[0]);
  const to = localDateStr(days[days.length - 1]);
  const given = useMemo(() => (occupancy ? indexSlots(Object.entries(occupancy)) : null), [occupancy]);
  const [fetched, setFetched] = useState(null);
  const [failed, setFailed] = useState(false);
  const byHomestay = given || fetched;

  const ids = homestays.map((h) => h._id).join(',');

  useEffect(() => {
    if (!ids || occupancy) return;
    let cancelled = false;
    setFailed(false);
    Promise.all(homestays.map((h) => getOwnerCalendar(h._id, from, to)))
      .then((results) => {
        if (cancelled) return;
        setFetched(indexSlots(results.map((res, i) => [homestays[i]._id, res.data?.slots])));
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, from, to, occupancy]);

  if (homestays.length === 0) return null;

  const statusOf = (homestayId, date, period) => byHomestay?.[homestayId]?.[date]?.[period]?.status || 'available';

  let booked = 0;
  let total = 0;
  if (byHomestay) {
    homestays.forEach((h) =>
      days.forEach((d) => {
        ['day', 'night'].forEach((p) => {
          total += 1;
          if (statusOf(h._id, localDateStr(d), p) === 'booked') booked += 1;
        });
      })
    );
  }

  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  const showNames = homestays.length > 1;

  return (
    <section className="card p-5 md:p-6" aria-label={`Occupancy for the next ${days.length} days`}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="text-base font-medium text-ink-900">Next {days.length} days</h2>
          <p className="mt-1 text-sm text-ink-500">
            {failed
              ? 'Could not load your calendar right now'
              : byHomestay
                ? `${booked} of ${total} slots booked`
                : 'Loading slots'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-4 text-xs text-ink-500 sm:flex">
            <span className="flex items-center gap-1.5">
              <SlotDot day="booked" night="booked" label="Booked" /> Booked
            </span>
            <span className="flex items-center gap-1.5">
              <SlotDot day="closed" night="closed" label="Blocked" /> Blocked
            </span>
            <span className="flex items-center gap-1.5">
              <SlotDot label="Open" /> Open
            </span>
          </div>
          <Link to="/calendar" className="link tap text-sm">
            Open calendar
          </Link>
        </div>
      </div>

      <div className={`mt-5 ${showNames ? 'md:grid md:grid-cols-[160px_minmax(0,1fr)] md:gap-x-4' : ''}`}>
        {showNames && <span className="hidden md:block" />}
        <div className="grid gap-1" style={columns}>
          {days.map((d, i) => {
            const isToday = i === 0;
            return (
              <div key={d.toISOString()} className="text-center">
                <p className="text-xs text-ink-500">
                  {d.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, isMobile ? 1 : 3)}
                </p>
                <p
                  className={`mx-auto mt-0.5 flex h-6 w-fit min-w-6 items-center justify-center rounded-md px-1 text-sm ${
                    isToday ? 'bg-ink-900 font-medium text-white' : 'text-ink-900'
                  }`}
                >
                  {d.getDate()}
                </p>
              </div>
            );
          })}
        </div>

        {homestays.map((h) => (
          <div key={h._id} className="contents">
            {showNames && (
              <p className="mt-4 truncate text-xs text-ink-700 md:mt-2 md:flex md:h-8 md:items-center md:text-sm" title={h.title}>
                {h.title}
              </p>
            )}
            <div className="mt-2 grid gap-1" style={columns}>
              {days.map((d) => {
                const date = localDateStr(d);
                const day = statusOf(h._id, date, 'day');
                const night = statusOf(h._id, date, 'night');
                return (
                  <div
                    key={date}
                    title={`${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: day ${day === 'closed' ? 'blocked' : day}, night ${night === 'closed' ? 'blocked' : night}`}
                    className={`flex h-8 overflow-hidden rounded-md border border-line ${byHomestay ? '' : 'opacity-40'}`}
                  >
                    <Half status={day} side="day" />
                    <Half status={night} side="night" />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
