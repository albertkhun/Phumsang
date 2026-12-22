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

// Shrinks a photo in the browser before upload: longest side at most
// `maxSide` px, saved as JPEG. The server keeps photos at 1600px anyway, so
// this only cuts upload time (phone photos are often 3–8 MB). Anything the
// browser can't read, or that would not get smaller, is sent as it is.
const RESIZABLE = ['image/jpeg', 'image/png', 'image/webp'];

const loadBitmap = async (file) => {
  if (typeof createImageBitmap === 'function') {
    try {
      // from-image: phone photos keep their EXIF rotation.
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fall back to an <img> below */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
};

export async function resizeImage(file, maxSide = 1600, quality = 0.85) {
  if (!file || !RESIZABLE.includes(file.type)) return file;
  try {
    const source = await loadBitmap(file);
    const width = source.width;
    const height = source.height;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    // Already small and light: nothing to gain.
    if (scale === 1 && file.size <= 600 * 1024) {
      source.close?.();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    // JPEG has no transparency: put PNGs on white instead of black.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    source.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}
