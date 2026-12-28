import { SITE, homestayPath } from '../seo/homestaySeo.js';
import { API_BASE, escapeHtml } from '../seo/server.js';

// Serves /sitemap.xml (see vercel.json): the main pages plus every live
// homestay, so new listings reach Google without anyone editing a file.

const PAGES = ['/', '/explore', '/map', '/become-partner', '/terms', '/privacy'];
const PAGE_SIZE = 50; // the API's maximum
const MAX_PAGES = 100;

const liveHomestays = async () => {
  const all = new Map();
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const res = await fetch(`${API_BASE}/homestays?limit=${PAGE_SIZE}&page=${page}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`homestays HTTP ${res.status}`);
    const { data } = await res.json();
    data.homestays.forEach((h) => all.set(h._id, h));
    if (page * PAGE_SIZE >= data.pagination.total) break;
  }
  return [...all.values()];
};

const entry = (path, updatedAt) => {
  const day = updatedAt && !Number.isNaN(Date.parse(updatedAt)) ? new Date(updatedAt).toISOString() : null;
  return `  <url>\n    <loc>${escapeHtml(SITE + path)}</loc>${day ? `\n    <lastmod>${day}</lastmod>` : ''}\n  </url>`;
};

export default async function handler(req, res) {
  let homestays;
  try {
    homestays = await liveHomestays();
  } catch (err) {
    // A temporary error makes Google keep the last list; a list without the
    // homestays would look as if they had been removed.
    console.error('[seo] sitemap failed:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '600');
    return res.status(503).send('Sitemap is temporarily unavailable.');
  }
  const urls = [...PAGES.map((p) => entry(p)), ...homestays.map((h) => entry(homestayPath(h), h.updatedAt))];
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  return res
    .status(200)
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
}
