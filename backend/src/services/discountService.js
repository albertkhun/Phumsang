const { HomestayDiscount } = require('../models');
const { todayIST, addDays } = require('../utils/dates');
const { round2 } = require('../utils/bookingAmounts');

// Owner discounts: separate Day / Night per-person prices that replace a
// homestay's normal prices on the dates the discount covers. Normal prices
// are never modified. If several discounts cover the same date and slot the
// lowest price wins (the best deal for the guest).

const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday

// Does this discount's schedule cover the calendar date ('YYYY-MM-DD')?
const appliesOn = (discount, date) => {
  if (!discount || !discount.isActive) return false;
  switch (discount.scheduleType) {
    case 'always':
      return true;
    case 'dates':
      return Array.isArray(discount.dates) && discount.dates.includes(date);
    case 'range':
      return !!discount.startDate && !!discount.endDate && date >= discount.startDate && date <= discount.endDate;
    case 'weekly':
      return Array.isArray(discount.weekdays) && discount.weekdays.includes(weekdayOf(date));
    default:
      return false;
  }
};

const basePrice = (homestay, period) => Number(period === 'day' ? homestay.dayPrice : homestay.nightPrice) || 0;

const percentOff = (original, price) => (original > 0 ? Math.round(((original - price) / original) * 100) : 0);

// What one guest pays for one slot. A discount only counts while it is
// below the normal price (the owner may have raised or lowered that later).
const resolvePrice = (homestay, discounts, date, period) => {
  const originalPrice = basePrice(homestay, period);
  let best = null;
  for (const d of discounts || []) {
    const price = Number(period === 'day' ? d.dayPrice : d.nightPrice);
    if (!(price > 0) || !(price < originalPrice)) continue;
    if (!appliesOn(d, date)) continue;
    if (!best || price < best.price) best = { price, discountId: d.id };
  }
  if (!best) return { price: originalPrice, originalPrice, percentOff: 0, discounted: false };
  return {
    price: best.price,
    originalPrice,
    percentOff: percentOff(originalPrice, best.price),
    discounted: true,
    discountId: best.discountId,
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

// Active discounts for several homestays at once: Map(homestayId → rows).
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

const priceInfo = (r) => ({ price: r.price, originalPrice: r.originalPrice, percentOff: r.percentOff });

// Sparse map of the dates (from today, `days` ahead) that have a discount:
//   { '2026-12-18': { day: { price, originalPrice, percentOff }, night: {...} } }
// Dates and slots with no discount are left out, so the client falls back to
// the normal price.
const buildPriceMap = (homestay, discounts, days) => {
  const map = {};
  if (!discounts || discounts.length === 0) return map;
  // Starts a day early: the guest date strip is built from UTC dates, which
  // can still be "yesterday" in India in the early morning.
  const start = addDays(todayIST(), -1);
  for (let i = 0; i < days + 1; i += 1) {
    const date = addDays(start, i);
    const entry = {};
    ['day', 'night'].forEach((period) => {
      const r = resolvePrice(homestay, discounts, date, period);
      if (r.discounted) entry[period] = priceInfo(r);
    });
    if (entry.day || entry.night) map[date] = entry;
  }
  return map;
};

// The nearest upcoming discount per slot, for listing cards:
//   { day: { price, originalPrice, percentOff, date } | null, night: {...} | null }
// null when no discount applies in the next `days` days.
const buildOffer = (homestay, discounts, days) => {
  const offer = { day: null, night: null };
  if (!discounts || discounts.length === 0) return offer;
  const start = todayIST();
  for (let i = 0; i < days && (!offer.day || !offer.night); i += 1) {
    const date = addDays(start, i);
    ['day', 'night'].forEach((period) => {
      if (offer[period]) return;
      const r = resolvePrice(homestay, discounts, date, period);
      if (r.discounted) offer[period] = { ...priceInfo(r), date };
    });
  }
  return offer;
};

const OFFER_DAYS = 120;
const PRICE_MAP_DAYS = 30;

// Adds `offer` (and, with { priceMap: true }, `discountPrices`) to guest-facing
// homestay JSON. `entries` is [{ json, homestay }].
const attachGuestPricing = async (entries, { priceMap = false } = {}) => {
  const byHomestay = await loadActiveByHomestay(entries.map((e) => e.homestay.id));
  entries.forEach(({ json, homestay }) => {
    const discounts = byHomestay.get(homestay.id) || [];
    const offer = buildOffer(homestay, discounts, OFFER_DAYS);
    json.offer = offer.day || offer.night ? offer : null;
    if (priceMap) json.discountPrices = buildPriceMap(homestay, discounts, PRICE_MAP_DAYS);
  });
};

// Owner-facing: adds `discountPrices` for the next `days` days to each
// homestay JSON, so the manual-booking forms can suggest the discounted total.
const attachOwnerPricing = async (entries, days = 120) => {
  const byHomestay = await loadActiveByHomestay(entries.map((e) => e.homestay.id));
  entries.forEach(({ json, homestay }) => {
    json.discountPrices = buildPriceMap(homestay, byHomestay.get(homestay.id) || [], days);
  });
};

module.exports = {
  appliesOn,
  resolvePrice,
  computeTotal,
  loadActive,
  loadActiveByHomestay,
  buildPriceMap,
  buildOffer,
  attachGuestPricing,
  attachOwnerPricing,
};