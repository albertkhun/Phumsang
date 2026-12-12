// Display helpers shared by homestay cards, the map and search.

export const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');

// Readable place for a homestay (older records stored location as text).
export function placeOf(homestay) {
  const loc = homestay.location;
  if (typeof loc === 'string') return loc;
  return loc?.name || loc?.address || homestay.address || '';
}

// ── Owner discounts ──────────────────────────────────────────────────────────

// The normal per-person price for a slot ('day' | 'night').
export const normalPriceOf = (homestay, period) =>
  Number(period === 'night' ? homestay?.nightPrice : homestay?.dayPrice) || 0;

// What one guest pays for a slot on a date, discounts included.
// `homestay.discountPrices` (detail page) lists only the dates that have a
// discount; every other date is the normal price. The server charges the same
// amount at checkout.
export function priceFor(homestay, date, period) {
  const original = normalPriceOf(homestay, period);
  const hit = date ? homestay?.discountPrices?.[date]?.[period] : null;
  if (!hit) return { price: original, originalPrice: original, percentOff: 0, discounted: false };
  return {
    price: Number(hit.price) || original,
    originalPrice: Number(hit.originalPrice) || original,
    percentOff: Number(hit.percentOff) || 0,
    discounted: true,
  };
}

// The nearest upcoming discount for a slot, for listing cards (`homestay.offer`),
// or null when the homestay has none.
export function offerFor(homestay, period) {
  const o = homestay?.offer?.[period];
  if (!o) return null;
  return { price: Number(o.price), originalPrice: Number(o.originalPrice), percentOff: Number(o.percentOff) || 0 };
}