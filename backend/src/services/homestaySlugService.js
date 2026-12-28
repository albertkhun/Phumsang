const { UniqueConstraintError } = require('sequelize');
const { sequelize, Homestay, HomestaySlug } = require('../models');

// Homestay web addresses: "Salam Cottage" → phumsang.in/salam-cottage.

const MAX_LENGTH = 80;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// First words of the guest site's own addresses (guest/src/routes/AppRoutes.jsx
// and guest/vercel.json), plus some it may want later. Add new pages here.
const RESERVED = new Set([
  'explore', 'map', 'search', 'homestays', 'login', 'logout', 'signup', 'create-account', 'complete-profile',
  'terms', 'privacy', 'booking', 'bookings', 'favorites', 'profile', 'become-partner', 'api', 'assets', 'index',
  'admin', 'owner', 'owners', 'partner', 'partners', 'about', 'contact', 'help', 'support', 'faq', 'blog', 'offers',
  'account', 'settings', 'payment', 'payments', 'refund', 'cancellation', 'reviews', 'gallery', 'news', 'careers',
]);

const slugify = (title) => {
  let slug = String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’`]/g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length > MAX_LENGTH) {
    // Cut at a word when there is one.
    const cut = slug.slice(0, MAX_LENGTH + 1);
    slug = cut.includes('-') ? cut.slice(0, cut.lastIndexOf('-')) : cut.slice(0, MAX_LENGTH);
  }
  // Nothing left, e.g. a name written in Meitei Mayek or Hindi.
  if (!slug) return 'homestay';
  return RESERVED.has(slug) || UUID.test(slug) ? `${slug}-homestay` : slug;
};

// Reserves the address for homestay.title and sets homestay.slug; the caller
// saves the homestay in the same transaction. The homestay must already exist.
const assignSlug = async (homestay, transaction) => {
  const base = slugify(homestay.title);
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    let row = await HomestaySlug.findByPk(slug, { transaction });
    if (!row) {
      try {
        row = await HomestaySlug.create({ slug, homestayId: homestay.id }, { transaction });
      } catch (err) {
        // Someone else took it this moment: try the next one.
        if (!(err instanceof UniqueConstraintError)) throw err;
        continue;
      }
    }
    // Its own, new or from before (renamed back).
    if (row.homestayId === homestay.id) {
      homestay.slug = slug;
      return slug;
    }
  }
};

// Same address for both names, so an edit such as a capital letter or an
// extra space keeps the current one.
const sameSlug = (a, b) => slugify(a) === slugify(b);

// The homestay's id from what is in a URL: its id, or any address it has had.
const resolveHomestayId = async (value) => {
  const key = String(value || '').trim();
  if (UUID.test(key)) return key;
  if (!key || key.length > 100) return null;
  const row = await HomestaySlug.findByPk(key.toLowerCase());
  return row ? row.homestayId : null;
};

// Homestays from before addresses existed, oldest first so they get the
// plain name.
const fillMissingSlugs = async () => {
  const homestays = await Homestay.findAll({ where: { slug: null }, order: [['createdAt', 'ASC'], ['id', 'ASC']] });
  for (const homestay of homestays) {
    await sequelize.transaction(async (transaction) => {
      await assignSlug(homestay, transaction);
      // Not an edit by the owner: keep the last-updated time.
      await homestay.save({ transaction, fields: ['slug'], silent: true });
    });
  }
  if (homestays.length) console.log(`[slugs] Created web addresses for ${homestays.length} homestay(s)`);
};

module.exports = { slugify, sameSlug, assignSlug, resolveHomestayId, fillMissingSlugs };
