const { todayIST } = require('./dates');

// Validation shared by owner discounts (HomestayDiscount) and admin
// discounts (PlatformDiscount): Day / Night per-person prices, a kitchen use
// charge, and the schedule (specific dates, a range, weekdays or always).

const MAX_SPECIFIC_DATES = 60;
const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;
const SCHEDULE_TYPES = ['dates', 'range', 'weekly', 'always'];

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

// A real calendar date in YYYY-MM-DD form (rejects e.g. 2026-13-45).
const isValidDate = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
};

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const blank = (value) => value === undefined || value === null || String(value).trim() === '';

// One optional price: blank → null. Day/Night must be above ₹0; the kitchen
// charge may be ₹0 (free kitchen use).
const parseAmount = (value, label, { allowZero = false } = {}) => {
  if (blank(value)) return null;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) {
    throw httpError(400, `${label} discount price must be ${allowZero ? '₹0 or more' : 'more than ₹0'}.`);
  }
  return Math.round(n * 100) / 100;
};

const SLOTS = [
  { key: 'dayPrice', normal: 'dayPrice', label: 'Day', what: 'day price' },
  { key: 'nightPrice', normal: 'nightPrice', label: 'Night', what: 'night price' },
  { key: 'kitchenPrice', normal: 'kitchenCharge', label: 'Kitchen use', what: 'kitchen use charge', allowZero: true },
];

/**
 * Validates dayPrice / nightPrice / kitchenPrice. Each must be lower than the
 * normal price of every homestay in `homestays` (one for owners, the
 * selected ones for admins; empty = all homestays, nothing to compare).
 * `named` adds the homestay's title to the error messages.
 * Returns { dayPrice, nightPrice, kitchenPrice } (null = no discount).
 */
const parsePrices = (body, homestays = [], { named = false } = {}) => {
  const out = {};
  SLOTS.forEach((slot) => {
    const price = parseAmount(body[slot.key], slot.label, { allowZero: slot.allowZero });
    out[slot.key] = price;
    if (price === null) return;
    homestays.forEach((h) => {
      const normal = Number(h[slot.normal]) || 0;
      const whose = named ? `${h.title}'s` : 'the';
      if (slot.key === 'kitchenPrice' && normal <= 0) {
        throw httpError(
          400,
          named ? `${h.title} has no kitchen use charge, so it cannot get a kitchen discount.` : 'Set a kitchen use charge for this homestay before adding a kitchen discount.'
        );
      }
      if (price >= normal) {
        throw httpError(400, `${slot.label} discount price must be less than ${whose} normal ${slot.what} of ${inr(normal)}.`);
      }
    });
  });
  if (out.dayPrice === null && out.nightPrice === null && out.kitchenPrice === null) {
    throw httpError(400, 'Enter a discounted Day price, Night price or kitchen use charge.');
  }
  return out;
};

const parseName = (body) => {
  const name = blank(body.name) ? '' : String(body.name).trim();
  if (name.length > 80) throw httpError(400, 'The discount name can be at most 80 characters.');
  return name || null;
};

// Validates the schedule. Fields that do not belong to the chosen type are
// cleared (null).
const parseSchedule = (body) => {
  const { scheduleType } = body;
  if (!SCHEDULE_TYPES.includes(scheduleType)) {
    throw httpError(400, 'Choose when the discount applies: specific dates, a date range, weekdays or always.');
  }

  const today = todayIST();
  const fields = { scheduleType, dates: null, startDate: null, endDate: null, weekdays: null };

  if (scheduleType === 'dates') {
    const list = Array.isArray(body.dates) ? body.dates : [];
    if (!list.every(isValidDate)) throw httpError(400, 'Dates must be valid YYYY-MM-DD dates.');
    const dates = [...new Set(list)].sort();
    if (dates.length === 0) throw httpError(400, 'Select at least one date.');
    if (dates.length > MAX_SPECIFIC_DATES) throw httpError(400, `You can select at most ${MAX_SPECIFIC_DATES} dates. Use a date range for longer periods.`);
    if (dates[dates.length - 1] < today) throw httpError(400, 'All the selected dates are in the past.');
    fields.dates = dates;
  } else if (scheduleType === 'range') {
    const { startDate, endDate } = body;
    if (!isValidDate(startDate) || !isValidDate(endDate)) throw httpError(400, 'Choose a start date and an end date.');
    if (endDate < startDate) throw httpError(400, 'The end date must be on or after the start date.');
    const span = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / DAY_MS + 1;
    if (span > MAX_RANGE_DAYS) throw httpError(400, `A date range can be at most ${MAX_RANGE_DAYS} days. Use “Always active” for longer offers.`);
    if (endDate < today) throw httpError(400, 'The date range is in the past.');
    fields.startDate = startDate;
    fields.endDate = endDate;
  } else if (scheduleType === 'weekly') {
    const list = Array.isArray(body.weekdays) ? body.weekdays.map(Number) : [];
    if (!list.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) throw httpError(400, 'Weekdays must be between Sunday and Saturday.');
    const weekdays = [...new Set(list)].sort((a, b) => a - b);
    if (weekdays.length === 0) throw httpError(400, 'Select at least one weekday.');
    fields.weekdays = weekdays;
  }

  return fields;
};

module.exports = { httpError, isValidDate, parsePrices, parseName, parseSchedule, blank };
