const { QueryTypes } = require('sequelize');
const { sequelize, HomestayDiscount, PlatformDiscount, Homestay } = require('../models');
const { todayIST, addDays } = require('../utils/dates');
const { round2 } = require('../utils/bookingAmounts');

// Discounts replace a homestay's normal prices on the dates they cover:
//   - owner discounts (HomestayDiscount) for their own homestay;
//   - admin discounts (PlatformDiscount, "Phumsang offers") for one, several
//     or all homestays, optionally only for each homestay's first N online
//     bookings. Guest-facing (online) pricing only.
// Each sets Day / Night per-person prices and/or a kitchen use charge. Normal
// prices are never modified. If several discounts cover the same date and
// slot the lowest price wins (the best deal for the guest).
//
// The kitchen charge is paid at the homestay and is never part of the
// booking total; the discounted charge is only quoted and stored on the
// booking so the owner knows what to collect.

const COUNTED = ['confirmed', 'completed']; // bookings that "use" a discount

// 'day' | 'night' are booking slots; 'kitchen' is the kitchen use charge.
const PERIODS = ['day', 'night', 'kitchen'];
const PRICE_FIELD = { day: 'dayPrice', night: 'nightPrice', kitchen: 'kitchenPrice' };
const NORMAL_FIELD = { day: 'dayPrice', night: 'nightPrice', kitchen: 'kitchenCharge' };

const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday

const sourceOf = (d) => (d instanceof PlatformDiscount ? 'platform' : 'owner');

// Does this discount's schedule cover the calendar date ('YYYY-MM-DD')?
// `weekday` can be passed when it is already known.
const appliesOn = (discount, date, weekday = null) => {
  if (!discount || !discount.isActive) return false;
  switch (discount.scheduleType) {
    case 'always':
      return true;
    case 'dates':
      return Array.isArray(discount.dates) && discount.dates.includes(date);
    case 'range':
      return !!discount.startDate && !!discount.endDate && date >= discount.startDate && date <= discount.endDate;
    case 'weekly':
      return Array.isArray(discount.weekdays) && discount.weekdays.includes(weekday === null ? weekdayOf(date) : weekday);
    default:
      return false;
  }
};

const basePrice = (homestay, period) => Number(homestay[NORMAL_FIELD[period]]) || 0;

// The discount's price for a period, or null when it doesn't discount it.
const discountPriceOf = (d, period) => {
  const raw = d[PRICE_FIELD[period]];
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  // Day / Night must stay above ₹0; the kitchen charge may be free.
  if (period === 'kitchen' ? n < 0 : n <= 0) return null;
  return n;
};

const percentOff = (original, price) => (original > 0 ? Math.round(((original - price) / original) * 100) : 0);

// What one guest pays for one slot ('day' | 'night'), or the kitchen charge
// ('kitchen'), on a date. A discount only counts while it is below the normal
// price (it may have been changed since).
const resolvePrice = (homestay, discounts, date, period) => {
  const originalPrice = basePrice(homestay, period);
  let best = null;
  for (const d of discounts || []) {
    const price = discountPriceOf(d, period);
    if (price === null || !(price < originalPrice)) continue;
    if (!appliesOn(d, date)) continue;
    if (!best || price < best.price) best = { price, discountId: d.id, source: sourceOf(d) };
  }
  if (!best) return { price: originalPrice, originalPrice, percentOff: 0, discounted: false };
  return {
    price: best.price,
    originalPrice,
    percentOff: percentOff(originalPrice, best.price),
    discounted: true,
    discountId: best.discountId,
    source: best.source,
  };
};

// Booking total with discounts applied: per-person price × guests, per slot.
const computeTotal = (slots, guestCount, homestay, discounts) =>
  round2(
    (slots || []).reduce(
      (sum, s) => sum + resolvePrice(homestay, discounts, s.date, s.period).price * (Number(guestCount) || 0),
      0
    )
  );

// Kitchen use charge for a booking: the lowest price across its stay dates.
// null when the homestay has no kitchen charge.
//   { charge, originalCharge, discounted, discountId?, source? }
const resolveKitchen = (homestay, discounts, slots) => {
  const originalCharge = basePrice(homestay, 'kitchen');
  if (!(originalCharge > 0)) return null;
  let best = null;
  [...new Set((slots || []).map((s) => s.date))].forEach((date) => {
    const r = resolvePrice(homestay, discounts, date, 'kitchen');
    if (r.discounted && (!best || r.price < best.price)) best = r;
  });
  if (!best) return { charge: originalCharge, originalCharge, discounted: false };
  return {
    charge: best.price,
    originalCharge,
    discounted: true,
    discountId: best.discountId,
    source: best.source,
  };
};

// Ids of the admin discounts that set at least one price of this booking
// (a slot, or the kitchen charge). Recorded on the booking for the
// "first N bookings per homestay" limit.
const platformDiscountsUsed = (slots, homestay, discounts, kitchen = null) => {
  const ids = new Set();
  (slots || []).forEach((s) => {
    const r = resolvePrice(homestay, discounts, s.date, s.period);
    if (r.discounted && r.source === 'platform') ids.add(r.discountId);
  });
  if (kitchen && kitchen.discounted && kitchen.source === 'platform') ids.add(kitchen.discountId);
  return [...ids];
};

// ── Loading ─────────────────────────────────────────────────────────────────

// Active owner discounts for several homestays at once: Map(homestayId → rows).
const loadActiveByHomestay = async (homestayIds) => {
  const map = new Map();
  const ids = [...new Set((homestayIds || []).filter(Boolean))];
  if (ids.length === 0) return map;
  const rows = await HomestayDiscount.findAll({ where: { homestayId: ids, isActive: true } });
  rows.forEach((r) => {
    if (!map.has(r.homestayId)) map.set(r.homestayId, []);
    map.get(r.homestayId).push(r);
  });
  return map;
};

const loadActive = async (homestayId) => (await loadActiveByHomestay([homestayId])).get(homestayId) || [];

// Confirmed bookings per (admin discount, homestay):
//   Map(`${discountId}:${homestayId}` → count). homestayIds null = every homestay.
const usageCounts = async (discountIds, homestayIds = null) => {
  const map = new Map();
  if (!discountIds || discountIds.length === 0) return map;
  if (homestayIds && homestayIds.length === 0) return map;
  const rows = await sequelize.query(
    `SELECT bpd.platform_discount_id AS discountId, bpd.homestay_id AS homestayId, COUNT(*) AS used
       FROM booking_platform_discounts bpd
       JOIN bookings b ON b.id = bpd.booking_id
      WHERE bpd.platform_discount_id IN (:discountIds)
        ${homestayIds ? 'AND bpd.homestay_id IN (:homestayIds)' : ''}
        AND b.status IN (:statuses)
      GROUP BY bpd.platform_discount_id, bpd.homestay_id`,
    { replacements: { discountIds, homestayIds, statuses: COUNTED }, type: QueryTypes.SELECT }
  );
  rows.forEach((r) => map.set(`${r.discountId}:${r.homestayId}`, Number(r.used) || 0));
  return map;
};

const usageKey = (discountId, homestayId) => `${discountId}:${homestayId}`;

// Active admin discounts, with those of `homestayIds` each one was given to.
const loadActivePlatform = (homestayIds) =>
  PlatformDiscount.findAll({
    where: { isActive: true },
    include: [
      { model: Homestay, as: 'homestays', attributes: ['id'], through: { attributes: [] }, where: { id: homestayIds }, required: false },
    ],
  });

const covers = (discount, homestayId) =>
  discount.appliesToAll || (discount.homestays || []).some((h) => h.id === homestayId);

// Admin discounts that still apply to each homestay: Map(homestayId → rows).
// A discount with a booking limit is left out for a homestay once that many
// of its confirmed bookings have used it.
const loadPlatformByHomestay = async (homestayIds) => {
  const map = new Map();
  const ids = [...new Set((homestayIds || []).filter(Boolean))];
  if (ids.length === 0) return map;
  const discounts = await loadActivePlatform(ids);
  if (discounts.length === 0) return map;
  const selected = new Map(discounts.map((d) => [d.id, new Set((d.homestays || []).map((h) => h.id))]));

  const limited = discounts.filter((d) => d.bookingLimitPerHomestay);
  const used = await usageCounts(limited.map((d) => d.id), ids);

  ids.forEach((homestayId) => {
    const list = discounts.filter(
      (d) =>
        (d.appliesToAll || selected.get(d.id).has(homestayId)) &&
        (!d.bookingLimitPerHomestay || (used.get(usageKey(d.id, homestayId)) || 0) < d.bookingLimitPerHomestay)
    );
    if (list.length) map.set(homestayId, list);
  });
  return map;
};

// Owner + admin discounts per homestay, for guest-facing prices and checkout.
const loadGuestDiscountsByHomestay = async (homestayIds) => {
  const [owner, platform] = await Promise.all([loadActiveByHomestay(homestayIds), loadPlatformByHomestay(homestayIds)]);
  const map = new Map();
  [...new Set((homestayIds || []).filter(Boolean))].forEach((id) => {
    const list = [...(owner.get(id) || []), ...(platform.get(id) || [])];
    if (list.length) map.set(id, list);
  });
  return map;
};

const loadForGuest = async (homestayId) => (await loadGuestDiscountsByHomestay([homestayId])).get(homestayId) || [];

// Admin discounts covering one homestay, for the owner's read-only list:
// [{ ...discount, used, limitReached }]. Other homestays' names are left out.
const platformDiscountsFor = async (homestayId) => {
  const discounts = (await loadActivePlatform([homestayId])).filter((d) => covers(d, homestayId));
  const used = await usageCounts(discounts.filter((d) => d.bookingLimitPerHomestay).map((d) => d.id), [homestayId]);
  return discounts.map((d) => {
    const { homestays, ...json } = d.toJSON();
    const count = used.get(usageKey(d.id, homestayId)) || 0;
    return {
      ...json,
      used: count,
      limitReached: !!d.bookingLimitPerHomestay && count >= d.bookingLimitPerHomestay,
    };
  });
};

// ── Guest / owner JSON ──────────────────────────────────────────────────────

const priceInfo = (r) => ({ price: r.price, originalPrice: r.originalPrice, percentOff: r.percentOff });

// `days` dates from `start` with their weekday. Kept for the few ranges in
// use: every homestay on a page needs the same ones.
const calendars = new Map();
const calendarFrom = (start, days) => {
  const key = `${start}|${days}`;
  if (!calendars.has(key)) {
    if (calendars.size > 20) calendars.clear();
    calendars.set(key, Array.from({ length: days }, (_, i) => {
      const date = addDays(start, i);
      return { date, weekday: weekdayOf(date) };
    }));
  }
  return calendars.get(key);
};

// The discounts that lower one of this homestay's prices, with that price
// worked out once: [{ d, price }], cheapest first.
const usableFor = (homestay, discounts, period) => {
  const normal = basePrice(homestay, period);
  return discounts
    .map((d) => ({ d, price: d.isActive ? discountPriceOf(d, period) : null }))
    .filter((x) => x.price !== null && x.price < normal)
    .sort((x, y) => x.price - y.price);
};

const bestOn = (usable, { date, weekday }) => usable.find(({ d }) => appliesOn(d, date, weekday));

const priceInfoFor = (homestay, period, price) => {
  const originalPrice = basePrice(homestay, period);
  return priceInfo({ price, originalPrice, percentOff: percentOff(originalPrice, price) });
};

// Sparse map of the dates (from today, `days` ahead) that have a discount:
//   { '2026-12-18': { day: { price, originalPrice, percentOff }, night: {...}, kitchen: {...} } }
// Dates and slots with no discount are left out, so the client falls back to
// the normal price.
const buildPriceMap = (homestay, discounts, days) => {
  const map = {};
  if (!discounts || discounts.length === 0) return map;
  const usable = PERIODS.map((period) => [period, usableFor(homestay, discounts, period)]).filter(([, list]) => list.length);
  if (!usable.length) return map;
  // Starts a day early: the guest's own date can still be "yesterday" in
  // India in the early morning.
  calendarFrom(addDays(todayIST(), -1), days + 1).forEach((on) => {
    usable.forEach(([period, list]) => {
      const best = bestOn(list, on);
      if (!best) return;
      if (!map[on.date]) map[on.date] = {};
      map[on.date][period] = priceInfoFor(homestay, period, best.price);
    });
  });
  return map;
};

// The nearest upcoming discount per slot, for listing cards:
//   { day: { price, originalPrice, percentOff, date } | null, night: …, kitchen: … }
// null when no discount applies in the next `days` days.
const buildOffer = (homestay, discounts, days) => {
  const offer = { day: null, night: null, kitchen: null };
  if (!discounts || discounts.length === 0) return offer;
  const calendar = calendarFrom(todayIST(), days);
  PERIODS.forEach((period) => {
    const usable = usableFor(homestay, discounts, period);
    if (!usable.length) return;
    const on = calendar.find((c) => bestOn(usable, c));
    if (on) offer[period] = { ...priceInfoFor(homestay, period, bestOn(usable, on).price), date: on.date };
  });
  return offer;
};

const OFFER_DAYS = 120;

// Adds `offer` (and, with { priceMapDays }, `discountPrices` for that many
// days) to guest-facing homestay JSON, owner and admin discounts included.
// `entries` is [{ json, homestay }].
const attachGuestPricing = async (entries, { priceMapDays = 0 } = {}) => {
  const byHomestay = await loadGuestDiscountsByHomestay(entries.map((e) => e.homestay.id));
  entries.forEach(({ json, homestay }) => {
    const discounts = byHomestay.get(homestay.id) || [];
    const offer = buildOffer(homestay, discounts, OFFER_DAYS);
    json.offer = offer.day || offer.night || offer.kitchen ? offer : null;
    if (priceMapDays) json.discountPrices = buildPriceMap(homestay, discounts, priceMapDays);
  });
};

// Owner-facing: adds `discountPrices` for the next `days` days to each
// homestay JSON, so the manual-booking forms can suggest the discounted total.
// Owner discounts only: admin discounts are for online bookings.
const attachOwnerPricing = async (entries, days = 120) => {
  const byHomestay = await loadActiveByHomestay(entries.map((e) => e.homestay.id));
  entries.forEach(({ json, homestay }) => {
    json.discountPrices = buildPriceMap(homestay, byHomestay.get(homestay.id) || [], days);
  });
};

module.exports = {
  COUNTED,
  appliesOn,
  resolvePrice,
  resolveKitchen,
  computeTotal,
  platformDiscountsUsed,
  loadActive,
  loadActiveByHomestay,
  loadForGuest,
  loadGuestDiscountsByHomestay,
  loadPlatformByHomestay,
  platformDiscountsFor,
  usageCounts,
  usageKey,
  buildPriceMap,
  buildOffer,
  attachGuestPricing,
  attachOwnerPricing,
};
