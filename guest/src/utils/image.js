// Asks Cloudinary for a resized copy in the best format the browser takes
// (AVIF/WebP), instead of the full 1600px upload. Other URLs pass through.
//   cldUrl(url, 600) → https://res.cloudinary.com/<cloud>/image/upload/f_auto,q_auto,c_limit,w_600/...
export function cldUrl(url, width) {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  // Already transformed (e.g. by an earlier call): leave as is.
  if (/\/upload\/[^/]*(f_auto|w_\d+)/.test(url)) return url;
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 1 ? 2 : 1;
  const w = Math.round(Math.min(width * dpr, 1600));
  return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${w}/`);
}
