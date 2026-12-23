const { Op } = require('sequelize');
const { Slot } = require('../models');

const emptyPeriod = () => ({ status: 'available', booking: null, manuallyBooked: false });

const toPeriod = (row) =>
  row ? { status: row.status, booking: row.bookingId, manuallyBooked: row.manuallyBooked } : emptyPeriod();

// Rows for the given (date, period) units of one homestay.
const findUnits = (homestayId, units, options = {}) =>
  Slot.findAll({
    where: {
      homestayId,
      [Op.or]: units.map(({ date, period }) => ({ date, period })),
    },
    ...options,
  });

// Returns one entry per date with explicit day/night status, filling in
// implicit 'available' units, so the calendar UI always gets a complete list.
// Shape: { homestay, date, day: { status, booking, manuallyBooked }, night: {...} }
const getSlotsForRange = async (homestayId, dates, { transaction } = {}) => {
  const rows = await Slot.findAll({ where: { homestayId, date: dates }, transaction });
  const byKey = new Map(rows.map((r) => [`${r.date}|${r.period}`, r]));

  return dates.map((date) => ({
    homestay: homestayId,
    date,
    day: toPeriod(byKey.get(`${date}|day`)),
    night: toPeriod(byKey.get(`${date}|night`)),
  }));
};

// getSlotsForRange for several homestays in one query.
// Returns { [homestayId]: [same entries as getSlotsForRange] }.
const getSlotsForHomestays = async (homestayIds, dates) => {
  if (!homestayIds.length) return {};
  const rows = await Slot.findAll({ where: { homestayId: homestayIds, date: dates } });
  const byKey = new Map(rows.map((r) => [`${r.homestayId}|${r.date}|${r.period}`, r]));
  return Object.fromEntries(
    homestayIds.map((id) => [
      id,
      dates.map((date) => ({
        homestay: id,
        date,
        day: toPeriod(byKey.get(`${id}|${date}|day`)),
        night: toPeriod(byKey.get(`${id}|${date}|night`)),
      })),
    ])
  );
};

// Throws a 409 on the first requested (date, period) unit that is not available.
// Pass { transaction, lock: true } to hold row locks until the transaction ends.
const assertSlotsAvailable = async (homestayId, requestedSlots, { transaction, lock = false } = {}) => {
  const rows = await findUnits(homestayId, requestedSlots, {
    transaction,
    ...(lock && transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  const taken = rows.find((r) => r.status !== 'available');
  if (taken) {
    const err = new Error(`The ${taken.period} slot on ${taken.date} is no longer available.`);
    err.statusCode = 409;
    throw err;
  }
};

// Marks the given units booked for a booking. Run inside a transaction after
// assertSlotsAvailable: the unique (homestay, date, period) index makes two
// concurrent bookings for the same unit fail instead of both succeeding.
const lockSlots = async (homestayId, requestedSlots, bookingPk, manuallyBooked = false, { transaction } = {}) => {
  const existing = await findUnits(homestayId, requestedSlots, { transaction });
  const byKey = new Map(existing.map((r) => [`${r.date}|${r.period}`, r]));

  for (const { date, period } of requestedSlots) {
    const values = { status: 'booked', bookingId: bookingPk, manuallyBooked };
    const row = byKey.get(`${date}|${period}`);
    if (row) {
      // eslint-disable-next-line no-await-in-loop
      await row.update(values, { transaction });
    } else {
      // eslint-disable-next-line no-await-in-loop
      await Slot.create({ homestayId, date, period, ...values }, { transaction });
    }
  }
};

// Reverts units back to available (cancellation). When bookingPk is given,
// only units still held by that booking are released.
const releaseSlots = async (homestayId, requestedSlots, bookingPk = null, { transaction } = {}) => {
  if (!requestedSlots.length) return;
  await Slot.update(
    { status: 'available', bookingId: null, manuallyBooked: false },
    {
      where: {
        homestayId,
        [Op.or]: requestedSlots.map(({ date, period }) => ({ date, period })),
        ...(bookingPk ? { bookingId: bookingPk } : {}),
      },
      transaction,
    }
  );
};

// The slot row for one unit, if one exists.
const getUnit = (homestayId, date, period, options = {}) =>
  Slot.findOne({ where: { homestayId, date, period }, ...options });

// Owner manually sets a single period's status ('available' | 'booked' | 'closed').
// Returns the date in calendar shape.
const setSlotStatus = async (homestayId, date, period, status, { transaction } = {}) => {
  const values =
    status === 'booked'
      ? { status, manuallyBooked: true }
      : { status, bookingId: null, manuallyBooked: false };

  const row = await getUnit(homestayId, date, period, { transaction });
  if (row) await row.update(values, { transaction });
  else await Slot.create({ homestayId, date, period, ...values }, { transaction });

  const [slot] = await getSlotsForRange(homestayId, [date], { transaction });
  return slot;
};

module.exports = {
  getSlotsForRange,
  getSlotsForHomestays,
  assertSlotsAvailable,
  lockSlots,
  releaseSlots,
  getUnit,
  setSlotStatus,
};
