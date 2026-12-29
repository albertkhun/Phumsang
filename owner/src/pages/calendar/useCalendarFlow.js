import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { getMyHomestays, getOwnerCalendar, updateOwnerSlot, createOfflineBooking } from '../../api/ownerApi';
import { localDateStr as toDateStr } from '../../utils/format';

export default function useCalendarFlow() {
  const [homestays, setHomestays] = useState([]);
  const [homestayId, setHomestayId] = useState(null);
  const [slotsByDate, setSlotsByDate] = useState({});
  const [loading, setLoading] = useState(true);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [savingKey, setSavingKey] = useState(null);
  // rangeStart lets the owner page forward/backward through the calendar in
  // 30-day windows instead of being locked to "today + 30 days".
  const [rangeStart, setRangeStart] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const rangeDates = useMemo(() => {
    const dates = [];
    for (let i = 0; i < 30; i += 1) {
      const d = new Date(rangeStart);
      d.setDate(rangeStart.getDate() + i);
      dates.push(toDateStr(d));
    }
    return dates;
  }, [rangeStart]);

  // Only the latest request may fill the calendar, so a late reply for the
  // previous homestay or month is never shown under the current one.
  const calendarRequest = useRef(0);
  const loadCalendar = useCallback((id, dates) => {
    if (!id) return;
    calendarRequest.current += 1;
    const request = calendarRequest.current;
    const isLatest = () => request === calendarRequest.current;
    setCalendarLoading(true);
    setError('');
    getOwnerCalendar(id, dates[0], dates[dates.length - 1])
      .then((res) => {
        if (!isLatest()) return;
        const map = {};
        res.data.slots.forEach((s) => {
          map[s.date] = s;
        });
        setSlotsByDate(map);
      })
      .catch((err) => isLatest() && setError(err.message))
      .finally(() => isLatest() && setCalendarLoading(false));
  }, []);

  // Load the owner's homestays once.
  useEffect(() => {
    getMyHomestays()
      .then((res) => {
        const list = res.data || [];
        setHomestays(list);
        if (list[0]) setHomestayId(list[0]._id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Reload the calendar whenever the selected homestay or visible range changes.
  useEffect(() => {
    if (homestayId) loadCalendar(homestayId, rangeDates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homestayId, rangeDates]);

  const goToPrevRange = () => {
    setRangeStart((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 30);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return d < today ? today : d;
    });
  };

  const goToNextRange = () => {
    setRangeStart((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 30);
      return d;
    });
  };

  // Apply a status ('booked' | 'closed' | 'available') to one or more periods
  // ('day', 'night') for a given date. Used by both "Book Dates" and "Block
  // Dates" actions, and by "Make Available" to reopen a slot.
  const applyStatus = async (date, periods, status) => {
    setActionError('');
    const key = `${date}`;
    setSavingKey(key);
    try {
      let cancelledOffline = false;
      for (const period of periods) {
        // eslint-disable-next-line no-await-in-loop
        const res = await updateOwnerSlot(homestayId, { date, period, status });
        if (/cancelled/i.test(res.message || '')) cancelledOffline = true;
      }
      // Reopening a slot of an offline booking cancels that whole booking,
      // which may free other dates too — reload to show them.
      if (cancelledOffline) loadCalendar(homestayId, rangeDates);
      setSlotsByDate((prev) => {
        const next = { ...prev, [date]: { ...prev[date] } };
        periods.forEach((period) => {
          next[date][period] = { ...next[date]?.[period], status, manuallyBooked: status === 'booked' };
        });
        return next;
      });
      return true;
    } catch (err) {
      setActionError(err.message);
      // An earlier period may already have been saved before this one
      // failed — reload so the calendar matches the server.
      loadCalendar(homestayId, rangeDates);
      return false;
    } finally {
      setSavingKey(null);
    }
  };

  // Records an offline booking for the given periods of one date. Returns
  // the saved booking, or null on error (message in actionError).
  const addOfflineBooking = async (date, periods, details) => {
    setActionError('');
    setSavingKey(date);
    try {
      const res = await createOfflineBooking(homestayId, {
        slots: periods.map((period) => ({ date, period })),
        ...details,
      });
      setSlotsByDate((prev) => {
        const next = { ...prev };
        res.data.slots.forEach((s) => {
          next[s.date] = s;
        });
        return next;
      });
      return res.data.booking;
    } catch (err) {
      setActionError(err.message);
      return null;
    } finally {
      setSavingKey(null);
    }
  };

  return {
    homestays,
    homestayId,
    setHomestayId,
    rangeDates,
    slotsByDate,
    loading,
    calendarLoading,
    error,
    actionError,
    savingKey,
    goToPrevRange,
    goToNextRange,
    canGoPrev: toDateStr(rangeStart) > toDateStr(new Date()),
    applyStatus,
    addOfflineBooking,
    clearActionError: () => setActionError(''),
  };
}
