// Helpers for the Vercel functions in api/ and the build (vite.config.js).

export const API_BASE = (process.env.VITE_API_URL || 'https://phumsang.in/api').replace(/\/$/, '');

// Owner-entered text goes into HTML and XML: escape everything that could end
// an attribute or open a tag.
export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// JSON inside <script>: "</script>" in a name must not close the tag.
export const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

// Puts a page's own title, description and link preview into the built page.
// seo.url is left out for the neutral app.html, which claims no address.
export const fillHead = (html, seo, jsonLd) => {
  const e = escapeHtml;
  const tags = [
    `<title>${e(seo.title)}</title>`,
    `<meta name="description" content="${e(seo.description)}" />`,
    ...(seo.noindex ? ['<meta name="robots" content="noindex" />'] : seo.url ? [`<link rel="canonical" href="${e(seo.url)}" />`] : []),
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Phumsang" />',
    `<meta property="og:title" content="${e(seo.title)}" />`,
    `<meta property="og:description" content="${e(seo.description)}" />`,
    ...(seo.url ? [`<meta property="og:url" content="${e(seo.url)}" />`] : []),
    ...(seo.image ? [`<meta property="og:image" content="${e(seo.image)}" />`] : []),
    '<meta name="twitter:card" content="summary_large_image" />',
    ...(jsonLd ? [`<script type="application/ld+json" data-page-seo>${scriptJson(jsonLd)}</script>`] : []),
  ].join('\n    ');

  return html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+(?:name="(?:description|robots|twitter:[^"]*)"|property="og:[^"]*")[^>]*>\s*/gi, '')
    // A function, so "$" in a name is not read as a replacement pattern.
    .replace(/<\/head>/i, () => `  ${tags}\n  </head>`);
};
