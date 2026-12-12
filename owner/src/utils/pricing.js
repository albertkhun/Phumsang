// Per-person price for one slot on one date, with the owner's discounts
// applied. `homestay.discountPrices` comes from the server (only dates that
// have a discount are listed); anything else is the normal price.
export const normalPrice = (homestay, period) =>
  Number(period === 'day' ? homestay?.dayPrice : homestay?.nightPrice) || 0;

export const priceOn = (homestay, date, period) => {
  const hit = homestay?.discountPrices?.[date]?.[period];
  return hit ? Number(hit.price) || 0 : normalPrice(homestay, period);
};

// True when any of the given periods has a discount on that date.
export const hasDiscountOn = (homestay, date, periods) =>
  (periods || []).some((p) => !!homestay?.discountPrices?.[date]?.[p]);