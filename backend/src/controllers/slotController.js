const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const Homestay = require('../models/Homestay');
const slotService = require('../services/slotService');

const isValidDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);

// @route GET /api/homestays/:id/availability?from=YYYY-MM-DD&to=YYYY-MM-DD
// @access Public
// Returns explicit day/night status for every date in range, used by the
// guest booking calendar.
const getAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { from, to } = req.query;

  if (!isValidDate(from) || !isValidDate(to)) {
    return failure(res, 400, 'from and to must be valid YYYY-MM-DD dates.');
  }

  const homestay = await Homestay.findById(id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');

  const dates = enumerateDates(from, to);
  const slots = await slotService.getSlotsForRange(id, dates);

  return success(res, 200, 'Availability fetched.', { slots });
});

// @route GET /api/owner/homestays/:id/calendar?from=&to=
// @access Private (owner - must own the homestay)
const getOwnerCalendar = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { from, to } = req.query;

  if (!isValidDate(from) || !isValidDate(to)) {
    return failure(res, 400, 'from and to must be valid YYYY-MM-DD dates.');
  }

  const homestay = await Homestay.findById(id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  if (String(homestay.owner) !== String(req.user._id)) {
    return failure(res, 403, 'You do not own this homestay.');
  }

  const dates = enumerateDates(from, to);
  const slots = await slotService.getSlotsForRange(id, dates);

  return success(res, 200, 'Calendar fetched.', { slots });
});

// @route PATCH /api/owner/homestays/:id/calendar
// body: { date, period: 'day'|'night', status: 'available'|'booked'|'closed' }
// @access Private (owner)
// Lets an owner manually close a slot, or mark it booked for an
// off-platform (phone/WhatsApp/walk-in) booking, or reopen it.
const updateOwnerSlot = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { date, period, status } = req.body;

  if (!isValidDate(date)) return failure(res, 400, 'date must be YYYY-MM-DD.');
  if (!['day', 'night'].includes(period)) return failure(res, 400, 'period must be day or night.');
  if (!['available', 'booked', 'closed'].includes(status)) {
    return failure(res, 400, 'status must be available, booked, or closed.');
  }

  const homestay = await Homestay.findById(id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  if (String(homestay.owner) !== String(req.user._id)) {
    return failure(res, 403, 'You do not own this homestay.');
  }

  const slot = await slotService.setSlotStatus(id, date, period, status);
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

module.exports = { getAvailability, getOwnerCalendar, updateOwnerSlot };
