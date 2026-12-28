const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { sequelize, Homestay, Booking } = require('../models');
const slotService = require('../services/slotService');
const notificationService = require('../services/notificationService');
const { include } = require('../services/bookingService');
const { resolveHomestayId } = require('../services/homestaySlugService');

// A real calendar date in YYYY-MM-DD form (rejects e.g. 2026-13-45).
const isValidDate = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
};

// Longest from→to span a calendar request may ask for. Each day becomes a
// row in an IN (...) list, so an unbounded range could exhaust memory.
const MAX_RANGE_DAYS = 400;
const DAY_MS = 24 * 60 * 60 * 1000;

// Returns an error message for a bad from/to pair, or null when it is fine.
const rangeError = (from, to) => {
  if (!isValidDate(from) || !isValidDate(to)) return 'from and to must be valid YYYY-MM-DD dates.';
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
  if (days < 0) return 'from must be on or before to.';
  if (days >= MAX_RANGE_DAYS) return `The date range can be at most ${MAX_RANGE_DAYS} days.`;
  return null;
};

// Loads the homestay and checks the logged-in owner owns it.
const findOwnedHomestay = async (req, res) => {
  const homestay = await Homestay.findByPk(req.params.id);
  if (!homestay) {
    failure(res, 404, 'Homestay not found.');
    return null;
  }
  if (homestay.ownerId !== req.user.id) {
    failure(res, 403, 'You do not own this homestay.');
    return null;
  }
  return homestay;
};

// @route GET /api/homestays/:id/availability?from=YYYY-MM-DD&to=YYYY-MM-DD
// @access Public
// Returns explicit day/night status for every date in range, used by the
// guest booking calendar.
const getAvailability = asyncHandler(async (req, res) => {
  const { from, to } = req.query;

  const badRange = rangeError(from, to);
  if (badRange) return failure(res, 400, badRange);

  // Like GET /api/homestays/:id, also takes the homestay's web address.
  const id = await resolveHomestayId(req.params.id);
  const homestay = id && (await Homestay.findByPk(id, { attributes: ['id'] }));
  if (!homestay) return failure(res, 404, 'Homestay not found.');

  const slots = await slotService.getSlotsForRange(id, enumerateDates(from, to));
  return success(res, 200, 'Availability fetched.', { slots });
});

// @route GET /api/owner/homestays/:id/calendar?from=&to=
// @access Private (owner - must own the homestay)
const getOwnerCalendar = asyncHandler(async (req, res) => {
  const { from, to } = req.query;

  const badRange = rangeError(from, to);
  if (badRange) return failure(res, 400, badRange);

  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;

  const slots = await slotService.getSlotsForRange(homestay.id, enumerateDates(from, to));
  return success(res, 200, 'Calendar fetched.', { slots });
});

// @route PATCH /api/owner/homestays/:id/calendar
// body: { date, period: 'day'|'night', status: 'available'|'booked'|'closed' }
// @access Private (owner)
// Lets an owner close a slot, mark it booked without details, or reopen it.
// Units held by a Phumsang (online) booking can't be changed here. Reopening
// a unit held by an offline booking cancels that offline booking.
const updateOwnerSlot = asyncHandler(async (req, res) => {
  const { date, period, status } = req.body;

  if (!isValidDate(date)) return failure(res, 400, 'date must be YYYY-MM-DD.');
  if (!['day', 'night'].includes(period)) return failure(res, 400, 'period must be day or night.');
  if (!['available', 'booked', 'closed'].includes(status)) {
    return failure(res, 400, 'status must be available, booked, or closed.');
  }

  const homestay = await findOwnedHomestay(req, res);
  if (!homestay) return undefined;

  const unit = await slotService.getUnit(homestay.id, date, period);
  const holder =
    unit && unit.status === 'booked' && unit.bookingId
      ? await Booking.findByPk(unit.bookingId, { include: [include.slots] })
      : null;

  if (holder && holder.status === 'confirmed') {
    if (holder.source === 'online') {
      return failure(res, 409, 'This slot is held by a Phumsang booking and is managed automatically.');
    }
    if (status === 'booked') {
      return success(res, 200, 'Slot updated.', (await slotService.getSlotsForRange(homestay.id, [date]))[0]);
    }
    // Reopening/closing a slot of an offline booking cancels that booking.
    const slot = await sequelize.transaction(async (t) => {
      await holder.update({ status: 'cancelled' }, { transaction: t });
      await slotService.releaseSlots(homestay.id, holder.slots, holder.id, { transaction: t });
      return slotService.setSlotStatus(homestay.id, date, period, status, { transaction: t });
    });
    Promise.resolve()
      .then(() => notificationService.notifyBookingCancelled(holder, 'owner'))
      .catch((err) => console.error('[Notify] booking.cancelled failed:', err));
    return success(res, 200, `Slot updated. Offline booking ${holder.bookingId} was cancelled.`, slot);
  }

  const slot = await slotService.setSlotStatus(homestay.id, date, period, status);
  return success(res, 200, 'Slot updated.', slot);
});

function enumerateDates(from, to) {
  const dates = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

module.exports = { getAvailability, getOwnerCalendar, updateOwnerSlot, findOwnedHomestay };
