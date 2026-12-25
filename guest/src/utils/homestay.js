// Display helpers shared by homestay cards, the map and search.

export const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');

// Readable place for a homestay (older records stored location as text).
export function placeOf(homestay) {
  const loc = homestay.location;
  if (typeof loc === 'string') return loc;
  return loc?.name || loc?.address || homestay.address || '';
}

// The host name the owner set on the homestay, else their account name.
export const hostName = (h) => String(h?.contactName || h?.owner?.fullName || '').trim();

// ── Discounts (owner and Phumsang offers) ───────────────────────────────────

// The normal per-person price for a slot ('day' | 'night'), or the flat
// kitchen use charge ('kitchen').
export const normalPriceOf = (homestay, period) => {
  if (period === 'kitchen') return Number(homestay?.kitchenCharge) || 0;
  return Number(period === 'night' ? homestay?.nightPrice : homestay?.dayPrice) || 0;
};

// What one guest pays for a slot on a date, discounts included.
// `homestay.discountPrices` (detail page) lists only the dates that have a
// discount; every other date is the normal price. The server charges the same
// amount at checkout.
export function priceFor(homestay, date, period) {
  const original = normalPriceOf(homestay, period);
  const hit = date ? homestay?.discountPrices?.[date]?.[period] : null;
  if (!hit) return { price: original, originalPrice: original, percentOff: 0, discounted: false };
  return {
    // The kitchen charge can be discounted to ₹0 (free).
    price: Number.isFinite(Number(hit.price)) ? Number(hit.price) : original,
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
// Kitchen use charge stored on a booking (the price quoted at booking time,
// discount included), falling back to the homestay's current charge for
// older bookings. null when there is no kitchen charge.
//   { charge, originalCharge, discounted }
export function bookingKitchen(booking) {
  const k = booking?.kitchen;
  if (k && k.charge !== null && k.charge !== undefined) {
    const charge = Number(k.charge) || 0;
    const originalCharge = Number(k.originalCharge) || charge;
    if (!(originalCharge > 0)) return null;
    return { charge, originalCharge, discounted: charge < originalCharge };
  }
  const normal = Number(booking?.homestay?.kitchenCharge) || 0;
  return normal > 0 ? { charge: normal, originalCharge: normal, discounted: false } : null;
}

// "Free" for ₹0, otherwise "₹1,200".
export const chargeText = (n) => (Number(n) === 0 ? 'Free' : `₹${inr(n)}`);
