import { homestaySeo, homestayJsonLd, homestayPath } from '../seo/homestaySeo.js';
import { HOME_SEO, SITE } from '../seo/pages.js';
import { API_BASE, fillHead } from '../seo/server.js';

// Serves a homestay's page, /salam-cottage (see vercel.json): the normal app
// page, with this homestay's own title, description and photo already in the HTML for Google
// and for link previews (WhatsApp doesn't run the app's JavaScript).
// Whatever goes wrong with the lookup, visitors still get the app.
// Its older addresses, /homestays/<id> and any previous name, redirect here.

// An id or a name; anything else is not a homestay.
const ADDRESS = /^[a-z0-9-]{1,100}$/i;
const LOOKUP_MS = 3000;

let shell = null; // app.html of this deployment (written by vite.config.js)
const loadShell = async (host) => {
  if (shell) return shell;
  // Preview deployments must use their own app.html (their own asset names).
  const origin = /^[a-z0-9.-]+\.vercel\.app$/i.test(host || '') ? `https://${host}` : SITE;
  const res = await fetch(`${origin}/app.html`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`app.html HTTP ${res.status}`);
  shell = await res.text();
  return shell;
};

// The page's current address, keeping extras such as ?utm_source=.
const currentUrl = (homestay, query) => {
  const extras = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (key !== 'id') [].concat(value).forEach((v) => extras.append(key, v));
  });
  return `${homestayPath(homestay)}${extras.size ? `?${extras}` : ''}`;
};

// { homestay } | { missing: true } | {} when the backend couldn't answer.
const lookup = async (id) => {
  if (!ADDRESS.test(id)) return { missing: true };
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

  if (found.homestay?.slug && found.homestay.slug !== id) {
    // Browsers must ask again each time: a homestay renamed back would
    // otherwise send them round in circles.
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    res.setHeader('Location', currentUrl(found.homestay, req.query));
    return res.status(301).end();
  }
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
