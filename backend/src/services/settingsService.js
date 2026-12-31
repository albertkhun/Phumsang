const { Setting } = require('../models');
const { DEFAULT_STAY_TIMES, parseStayTimes } = require('../utils/stayTimes');

// Platform settings with defaults. Values saved by an admin (Platform
// Settings) override these; everything else falls back to the defaults.
const DEFAULTS = {
  // Online advance per booked slot (₹). Seeded from ADVANCE_PER_SLOT.
  advancePerSlot: Number(process.env.ADVANCE_PER_SLOT) > 0 ? Number(process.env.ADVANCE_PER_SLOT) : 500,
  // Platform fee on the advance: fixed ₹ + % of advance, then GST on that.
  platformFeeFixed: 50,
  platformFeePercent: 2,
  gstPercent: 18,
  // How far ahead guests may book (days).
  bookingWindowDays: 365,
  // Shown on the websites and in message templates.
  contactPhone: process.env.PLATFORM_CONTACT_PHONE || '',
  contactEmail: process.env.PLATFORM_CONTACT_EMAIL || 'support.phumsang@gmail.com',
  contactWhatsapp: process.env.PLATFORM_CONTACT_WHATSAPP || '',
  // Owner Pro plan: monthly price (₹, GST included) and the discount for
  // longer terms; Pro stays on for planGraceDays after it ends.
  proMonthlyPrice: 499,
  proDiscount3m: 5,
  proDiscount6m: 10,
  proDiscount12m: 20,
  planGraceDays: 7,
  // Check-in / check-out times of every homestay without its own.
  stayTimes: DEFAULT_STAY_TIMES,
};

const NUMERIC = {
  advancePerSlot: { min: 1, max: 100000 },
  platformFeeFixed: { min: 0, max: 100000 },
  platformFeePercent: { min: 0, max: 100 },
  gstPercent: { min: 0, max: 100 },
  bookingWindowDays: { min: 1, max: 1095, integer: true },
  proMonthlyPrice: { min: 0, max: 1000000 },
  proDiscount3m: { min: 0, max: 90 },
  proDiscount6m: { min: 0, max: 90 },
  proDiscount12m: { min: 0, max: 90 },
  planGraceDays: { min: 0, max: 60, integer: true },
};
const TEXT = ['contactPhone', 'contactEmail', 'contactWhatsapp'];

// Short cache: settings change rarely, but checkout reads them often.
let cache = null;
let cachedAt = 0;
const TTL_MS = 30 * 1000;

const getAll = async () => {
  if (cache && Date.now() - cachedAt < TTL_MS) return cache;
  const rows = await Setting.findAll();
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  cache = { ...DEFAULTS, ...saved };
  cachedAt = Date.now();
  return cache;
};

const get = async (key) => (await getAll())[key];

// Validates and saves a partial update. Returns the full settings.
const update = async (changes) => {
  const errors = [];
  const toSave = {};
  Object.entries(changes || {}).forEach(([key, raw]) => {
    if (NUMERIC[key]) {
      const n = Number(raw);
      const rule = NUMERIC[key];
      if (!Number.isFinite(n) || n < rule.min || n > rule.max || (rule.integer && !Number.isInteger(n))) {
        errors.push(`${key} must be ${rule.integer ? 'a whole number ' : ''}between ${rule.min} and ${rule.max}.`);
      } else {
        toSave[key] = n;
      }
    } else if (TEXT.includes(key)) {
      toSave[key] = String(raw || '').trim().slice(0, 191);
    } else if (key === 'stayTimes') {
      try {
        toSave[key] = parseStayTimes(raw);
      } catch (err) {
        errors.push(err.message);
      }
    }
  });
  if (errors.length) {
    const err = new Error(errors.join(' '));
    err.statusCode = 422;
    throw err;
  }
  await Promise.all(Object.entries(toSave).map(([key, value]) => Setting.upsert({ key, value })));
  cache = null;
  return getAll();
};

// Public subset for the websites (/api/config).
const publicSettings = async () => {
  const s = await getAll();
  return {
    advancePerSlot: s.advancePerSlot,
    bookingWindowDays: s.bookingWindowDays,
    contactPhone: s.contactPhone,
    contactEmail: s.contactEmail,
    contactWhatsapp: s.contactWhatsapp,
    proMonthlyPrice: s.proMonthlyPrice,
    proDiscount3m: s.proDiscount3m,
    proDiscount6m: s.proDiscount6m,
    proDiscount12m: s.proDiscount12m,
    planGraceDays: s.planGraceDays,
    // Prefills the owner portal's "Add homestay" form.
    stayTimes: s.stayTimes,
  };
};

module.exports = { DEFAULTS, getAll, get, update, publicSettings };
