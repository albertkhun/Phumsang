import { homestaySeo, homestayJsonLd, HOME_SEO, SITE } from '../seo/homestaySeo.js';
import { API_BASE, fillHead } from '../seo/server.js';

// Serves /homestays/:id (see vercel.json): the normal app page, with this
// homestay's own title, description and photo already in the HTML for Google
// and for link previews (WhatsApp doesn't run the app's JavaScript).
// Whatever goes wrong with the lookup, visitors still get the app.

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const LOOKUP_MS = 3000;

let shell = null; // index.html of this deployment
const loadShell = async (host) => {
  if (shell) return shell;
  // Preview deployments must use their own index.html (their own asset names).
  const origin = /^[a-z0-9.-]+\.vercel\.app$/i.test(host || '') ? `https://${host}` : SITE;
  const res = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`index.html HTTP ${res.status}`);
  shell = await res.text();
  return shell;
};

// { homestay } | { missing: true } | {} when the backend couldn't answer.
const lookup = async (id) => {
  if (!UUID.test(id)) return { missing: true };
  try {
    const res = await fetch(`${API_BASE}/homestays/${id}`, { signal: AbortSignal.timeout(LOOKUP_MS) });
    if (res.status === 404) return { missing: true };
    if (!res.ok) return {};
    const { data } = await res.json();
    return data?._id ? { homestay: data } : {};
  } catch (err) {
    console.warn('[seo] homestay lookup failed:', id, err.message);
    return {};
  }
};

export default async function handler(req, res) {
  const id = String(req.query.id || '');
  let html;
  let found;
  try {
    [html, found] = await Promise.all([loadShell(req.headers.host), lookup(id)]);
  } catch (err) {
    console.error('[seo] app page unavailable:', err.message);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '30');
    return res.status(503).send('Phumsang is updating. Please refresh in a moment.');
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (found.homestay) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
    return res.status(200).send(fillHead(html, homestaySeo(found.homestay), homestayJsonLd(found.homestay)));
  }
  if (found.missing) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    return res
      .status(404)
      .send(fillHead(html, { ...HOME_SEO, title: 'Homestay not found | Phumsang', noindex: true }));
  }
  // Backend slow or down: the plain app page, not kept in the cache.
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(html);
}
