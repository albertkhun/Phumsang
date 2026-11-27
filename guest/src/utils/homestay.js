// Display helpers shared by homestay cards, the map and search.

export const inr = (n) => (Number(n) || 0).toLocaleString('en-IN');

// Readable place for a homestay (older records stored location as text).
export function placeOf(homestay) {
  const loc = homestay.location;
  if (typeof loc === 'string') return loc;
  return loc?.name || loc?.address || homestay.address || '';
}
