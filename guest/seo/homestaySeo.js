// A homestay's search and link-preview text, shared by the app (src/hooks/useSeo.js) and
// the Vercel functions in api/, so Google sees the same words either way.

import { SITE, PAGES, breadcrumbs } from './pages.js';

const tidy = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const shorten = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2)).replace(/[\s,.;:]+$/, '')}…`;
};

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Cloudinary copy in the size link previews expect.
const previewImage = (url) =>
  url && url.includes('res.cloudinary.com') && url.includes('/upload/')
    ? url.replace('/upload/', '/upload/f_jpg,q_auto,c_fill,w_1200,h_630/')
    : url || null;

// The homestay's page: /salam-cottage, or its id link while the API doesn't
// send a slug.
export const homestayPath = (h) => (h.slug ? `/${h.slug}` : `/homestays/${h._id || h.id}`);

// h: a homestay from GET /api/homestays/:id
export const homestaySeo = (h) => {
  const name = tidy(h.title);
  const place = tidy(tidy(h.address).split(',')[0]);
  const amenities = (h.amenities || []).slice(0, 4).join(', ');
  const written = tidy(h.description);
  const description = written
    ? shorten(written, 160)
    : shorten(
        `Stay at ${name}${place ? `, ${place}` : ''}, a Loktak homestay in Manipur. ` +
          `Day stay ${rupees(h.dayPrice)}, night stay ${rupees(h.nightPrice)} per person. ` +
          `${amenities ? `${amenities}. ` : ''}Book on Phumsang.`,
        200
      );
  return {
    title: `${name}${place ? `, ${place}` : ''} | Loktak Homestay | Phumsang`,
    description,
    url: `${SITE}${homestayPath(h)}`,
    image: previewImage(h.coverImage?.url),
    noindex: h.status !== 'active',
  };
};

// Facts for Google about the homestay (schema.org): only what is on the page,
// and where the page sits on the site.
export const homestayJsonLd = (h) => {
  const seo = homestaySeo(h);
  const { lat, lng } = h.location || {};
  const photos = [h.coverImage, ...(h.images || [])].map((p) => p?.url).filter(Boolean).slice(0, 8);
  const low = Math.min(h.dayPrice, h.nightPrice);
  const high = Math.max(h.dayPrice, h.nightPrice);
  const lodging = {
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    '@id': seo.url,
    name: tidy(h.title),
    description: tidy(h.description) || seo.description,
    url: seo.url,
    ...(photos.length ? { image: photos } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: tidy(h.address),
      addressRegion: 'Manipur',
      addressCountry: 'IN',
    },
    ...(Number.isFinite(lat) && Number.isFinite(lng)
      ? { geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng } }
      : {}),
    ...(Number.isFinite(low) && Number.isFinite(high)
      ? { priceRange: low === high ? `${rupees(low)} per person` : `${rupees(low)}–${rupees(high)} per person` }
      : {}),
    ...(h.amenities?.length
      ? { amenityFeature: h.amenities.map((a) => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })) }
      : {}),
  };
  return [lodging, breadcrumbs([PAGES['/explore'], { name: lodging.name, url: seo.url }])];
};
