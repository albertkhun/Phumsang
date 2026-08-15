const Slot = require('../models/Slot');

// Fetches (or lazily creates as 'available') the Slot doc for a homestay+date.
const getOrCreateSlot = async (homestayId, date) => {
  let slot = await Slot.findOne({ homestay: homestayId, date });
  if (!slot) {
    slot = await Slot.create({ homestay: homestayId, date });
  }
  return slot;
};

// Returns slot docs for a homestay across a date range, filling in implicit
// 'available' days that have no document yet - so the calendar UI always
// gets a complete, explicit list.
const getSlotsForRange = async (homestayId, dates) => {
  const existing = await Slot.find({ homestay: homestayId, date: { $in: dates } });
  const byDate = new Map(existing.map((s) => [s.date, s]));

  return dates.map(
    (date) =>
      byDate.get(date) || {
        homestay: homestayId,
        date,
        day: { status: 'available', booking: null, manuallyBooked: false },
        night: { status: 'available', booking: null, manuallyBooked: false },
      }
  );
};

// Checks that every requested (date, period) unit is currently available.
// Throws with a descriptive message on the first conflict found.
const assertSlotsAvailable = async (homestayId, requestedSlots) => {
  for (const { date, period } of requestedSlots) {
    const slot = await Slot.findOne({ homestay: homestayId, date });
    const periodStatus = slot ? slot[period].status : 'available';
    if (periodStatus !== 'available') {
      const err = new Error(
        `The ${period} slot on ${date} is no longer available.`
      );
      err.statusCode = 409;
      throw err;
    }
  }
};

// Marks the given (date, period) units as booked and links them to a booking.
const lockSlots = async (homestayId, requestedSlots, bookingId, manuallyBooked = false) => {
  for (const { date, period } of requestedSlots) {
    const slot = await getOrCreateSlot(homestayId, date);
    slot[period].status = 'booked';
    slot[period].booking = bookingId;
    slot[period].manuallyBooked = manuallyBooked;
    await slot.save();
  }
};

// Reverts the given (date, period) units back to available - used on
// cancellation or failed payment cleanup.
const releaseSlots = async (homestayId, requestedSlots) => {
  for (const { date, period } of requestedSlots) {
    const slot = await Slot.findOne({ homestay: homestayId, date });
    if (!slot) continue;
    slot[period].status = 'available';
    slot[period].booking = null;
    slot[period].manuallyBooked = false;
    await slot.save();
  }
};

// Owner manually sets a single period's status ('available' | 'booked' | 'closed').
const setSlotStatus = async (homestayId, date, period, status) => {
  const slot = await getOrCreateSlot(homestayId, date);
  slot[period].status = status;
  if (status !== 'booked') {
    slot[period].booking = null;
    slot[period].manuallyBooked = false;
  } else {
    slot[period].manuallyBooked = true;
  }
  await slot.save();
  return slot;
};

module.exports = {
  getOrCreateSlot,
  getSlotsForRange,
  assertSlotsAvailable,
  lockSlots,
  releaseSlots,
  setSlotStatus,
};
