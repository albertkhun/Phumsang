// Every public page's search and link-preview text, in one place. Used by:
//   - the build (vite.config.js), which writes each page's own HTML file, so
//     Google and WhatsApp see the right title before any JavaScript runs
//   - the app (src/hooks/useSeo.js), when a visitor moves between pages
//   - the sitemap (api/sitemap.js)
// A new public page needs a row here, its address in vercel.json, and its name
// in RESERVED in backend/src/services/homestaySlugService.js. A page Google
// should leave out goes in the X-Robots-Tag rule in vercel.json instead.
//
// Start each title with the page's menu name: Google builds the extra links
// under Phumsang's search result from titles, headings and menu words.

import { LEGAL } from '../src/utils/legal.js';

export const SITE = 'https://phumsang.in';

// name: how the page is called in menus and in Google's "Phumsang › …" trail.
export const PAGES = {
  '/': {
    title: "Manipur's Own Homestay Booking Platform | Phumsang",
    description:
      "Phumsang is Manipur's own homestay booking platform. Find floating homestays on Loktak Lake, compare photos and prices, and book a day or night stay online.",
  },
  '/explore': {
    name: 'Homestays',
    title: 'Homestays on Loktak Lake: Photos & Prices | Phumsang',
    description:
      'See every homestay on Phumsang around Loktak Lake, Manipur, with photos, amenities and day and night prices. Pick your dates and book online.',
  },
  '/become-partner': {
    name: 'List your homestay',
    title: 'List Your Homestay on Loktak Lake | Phumsang',
    description:
      'Own a homestay, resort or nature destination in Manipur? List it on Phumsang and reach travellers. Free to list, and no account needed to apply.',
  },
  '/map': {
    name: 'Map',
    title: 'Map of Loktak Lake Homestays | Phumsang',
    description: 'Find homestays and floating homestays around Loktak Lake, Manipur, on a map. Compare where they are and what they cost, then open one to book.',
  },
  '/search': {
    name: 'Search by date',
    title: 'Find a Homestay by Date | Phumsang',
    description: 'Choose your date and a day or night stay to see which Loktak Lake homestays are free, then book online with Phumsang.',
  },
  '/terms': {
    name: 'Terms of service',
    title: 'Terms of Service | Phumsang',
    description: 'The terms for booking a homestay on Phumsang: prices, the online advance, paying the balance at the homestay, cancellations and refunds.',
  },
  '/privacy': {
    name: 'Privacy policy',
    title: 'Privacy Policy | Phumsang',
    description: 'What personal details Phumsang collects when you browse, book or apply as a partner, why we need them, and the choices you have.',
  },
};
Object.entries(PAGES).forEach(([path, page]) => Object.assign(page, { url: SITE + path, image: `${SITE}/loktak-lake-hero.jpg` }));

export const HOME_SEO = PAGES['/'];

// "Phumsang › Homestays › Salam Cottage", shown by Google above a result.
// crumbs: [{ name, url }] after the home page.
export const breadcrumbs = (crumbs) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Phumsang', url: HOME_SEO.url }, ...crumbs].map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: c.url,
  })),
});

// Facts about a page for Google (schema.org): the site and the business on the
// home page, the trail on the others.
export const pageJsonLd = (path) =>
  path === '/'
    ? [
        { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Phumsang', alternateName: 'phumsang.in', url: HOME_SEO.url },
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'Phumsang',
          url: HOME_SEO.url,
          logo: `${SITE}/favicon.png`,
          email: LEGAL.contactEmail,
        },
      ]
    : breadcrumbs([PAGES[path]]);
