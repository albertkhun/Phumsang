const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { Homestay, Booking } = require('../models');
const slotService = require('../services/slotService');
const notificationService = require('../services/notificationService');
const { include } = require('../services/bookingService');
const { resolveHomestayId } = require('../services/homestaySlugService');
const { isValidDate } = require('../utils/dates');
const settingsService = require('../services/settingsService');
const { resolveStayTimes, isBookingClosed } = require('../utils/stayTimes');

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
// guest booking calendar. A free slot too close to its check-in to be booked
// online is 'closed' with reason 'cutoff'.
const getAvailability = asyncHandler(async (req, res) => {
  const { from, to } = req.query;

  const badRange = rangeError(from, to);
  if (badRange) return failure(res, 400, badRange);

  // Like GET /api/homestays/:id, also takes the homestay's web address.
  const id = await resolveHomestayId(req.params.id);
  const homestay = id && (await Homestay.findOne({ where: Homestay.publicWhere({ id }), attributes: ['id', 'stayTimes'] }));
  if (!homestay) return failure(res, 404, 'Homestay not found.');

  const slots = await slotService.getSlotsForRange(id, enumerateDates(from, to));
  const stayTimes = resolveStayTimes(homestay, await settingsService.getAll());
  const now = Date.now();
  slots.forEach((slot) => {
    ['day', 'night'].forEach((period) => {
      if (slot[period].status === 'available' && isBookingClosed({ date: slot.date, period }, stayTimes, now)) {
        slot[period] = { ...slot[period], status: 'closed', reason: 'cutoff' };
      }
    });
  });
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

  // Look and write under the homestay's lock, so a guest's payment can't take
  // the slot in between and then be overwritten.
  const { slot, cancelled } = await slotService.withHomestayLock(homestay.id, async (t) => {
    const unit = await slotService.getUnit(homestay.id, date, period, { transaction: t });
    const holder =
      unit && unit.status === 'booked' && unit.bookingId
        ? await Booking.findByPk(unit.bookingId, { include: [include.slots], transaction: t })
        : null;

    if (holder && holder.status === 'confirmed') {
      if (holder.source === 'online') {
        throw Object.assign(new Error('This slot is held by a Phumsang booking and is managed automatically.'), { statusCode: 409 });
      }
      if (status === 'booked') {
        return { slot: (await slotService.getSlotsForRange(homestay.id, [date], { transaction: t }))[0] };
      }
      // Reopening/closing a slot of an offline booking cancels that booking.
      await holder.update({ status: 'cancelled' }, { transaction: t });
      await slotService.releaseSlots(homestay.id, holder.slots, holder.id, { transaction: t });
      return { slot: await slotService.setSlotStatus(homestay.id, date, period, status, { transaction: t }), cancelled: holder };
    }
    return { slot: await slotService.setSlotStatus(homestay.id, date, period, status, { transaction: t }) };
  });

  if (cancelled) {
    Promise.resolve()
      .then(() => notificationService.notifyBookingCancelled(cancelled, 'owner'))
      .catch((err) => console.error('[Notify] booking.cancelled failed:', err));
    return success(res, 200, `Slot updated. Offline booking ${cancelled.bookingId} was cancelled.`, slot);
  }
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
