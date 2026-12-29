const crypto = require('crypto');
const { Op, literal, UniqueConstraintError } = require('sequelize');
const { sequelize, Booking, BookingSlot, Homestay, User } = require('../models');
const generateBookingId = require('../utils/generateBookingId');
const { isValidDate } = require('../utils/dates');

// Validates and de-duplicates [{ date, period }]. Returns null when invalid.
const normalizeSlots = (slots) => {
  if (!Array.isArray(slots) || slots.length === 0) return null;
  const seen = new Map();
  for (const s of slots) {
    if (!s || !isValidDate(s.date) || !['day', 'night'].includes(s.period)) return null;
    seen.set(`${s.date}|${s.period}`, { date: s.date, period: s.period });
  }
  return [...seen.values()].sort((a, b) =>
    a.date === b.date ? (a.period === 'day' ? -1 : 1) : a.date < b.date ? -1 : 1
  );
};

// ── Common query fragments ────────────────────────────────────────────────
const include = {
  slots: { model: BookingSlot, as: 'slots', separate: true, order: [['date', 'ASC'], ['period', 'ASC']] },
  guest: (attributes = ['id', 'fullName', 'phone']) => ({ model: User, as: 'guest', attributes }),
  homestay: (attributes, nested = []) => ({ model: Homestay, as: 'homestay', attributes, include: nested }),
};

// WHERE-clause value for Booking.id: bookings having at least one slot whose
// date matches (`op` is '>=' or '=').
const idsWithSlotDate = (op, date) => {
  if (!['>=', '='].includes(op)) throw new Error(`Unsupported operator ${op}`);
  return {
    [Op.in]: literal(`(SELECT bs.booking_id FROM booking_slots bs WHERE bs.date ${op} ${sequelize.escape(date)})`),
  };
};

// WHERE-clause value for Booking.id: bookings with at least one slot whose
// date falls in [from, to] (either bound optional, 'YYYY-MM-DD').
const idsWithSlotBetween = (from, to) => {
  const parts = [];
  if (from) parts.push(`bs.date >= ${sequelize.escape(from)}`);
  if (to) parts.push(`bs.date <= ${sequelize.escape(to)}`);
  return {
    [Op.in]: literal(`(SELECT bs.booking_id FROM booking_slots bs${parts.length ? ` WHERE ${parts.join(' AND ')}` : ''})`),
  };
};

/**
 * Creates a booking and its slot rows. Retries with a fresh public bookingId
 * on the (rare) collision. Returns the booking with `slots` loaded.
 */
const createBooking = async (fields, slots, { transaction } = {}) => {
  // The usual 3-digit ID first. After 3 collisions the day is filling up, so
  // use 5 digits, then 7, instead of failing the booking.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const digits = attempt < 3 ? 3 : attempt < 7 ? 5 : 7;
    const run = async (t) => {
      const booking = await Booking.create(
        {
          ...fields,
          bookingId: generateBookingId(digits),
          accessToken: crypto.randomBytes(24).toString('hex'),
        },
        { transaction: t }
      );
      booking.slots = await BookingSlot.bulkCreate(
        slots.map((s) => ({ bookingId: booking.id, date: s.date, period: s.period })),
        { transaction: t }
      );
      booking.setDataValue('slots', booking.slots);
      return booking;
    };

    try {
      // Own transaction, or a SAVEPOINT inside the caller's so a collision
      // can be rolled back and retried without aborting the outer work.
      // eslint-disable-next-line no-await-in-loop
      return await sequelize.transaction(transaction ? { transaction } : {}, run);
    } catch (err) {
      const collision =
        err instanceof UniqueConstraintError && (err.errors || []).some((e) => e.path === 'booking_id' || e.path === 'bookingId');
      if (!collision) throw err;
    }
  }
  throw new Error('Could not generate a unique booking ID. Please try again.');
};

// Constant-time comparison for booking access tokens.
const tokenMatches = (provided, expected) => {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = { normalizeSlots, isValidDate, include, idsWithSlotDate, idsWithSlotBetween, createBooking, tokenMatches };
