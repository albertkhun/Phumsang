const { Homestay, HomestayDiscount, PlatformDiscount, PlatformDiscountHomestay, User } = require('../models');
const discountService = require('./discountService');
const settingsService = require('./settingsService');
const { resolveStayTimes } = require('../utils/stayTimes');
const { resolveHomestayId } = require('./homestaySlugService');

// What guests browse, ready to send: every listed homestay as its card JSON
// (offer included), and recently opened homestay pages. Browsing is most of
// the traffic and the same for everyone, so building it once instead of per
// request is what lets one process serve many visitors.
//
// Safe because the API runs as ONE process (see ecosystem.config.js), like
// userCache. Any saved change to a homestay, a discount or an owner's plan
// drops it at once (hooks below); the TTL covers what changes by itself
// (offers starting or running out) and edits made outside Sequelize.
// Checkout never reads this: prices and slots are always checked fresh.
const TTL_MS = 30 * 1000;
const MAX_PAGES = 500;
const CHUNK = 200;

let version = 0;
let catalog = null; // { version, at, cards: [{ json, text, dayPrice, hasPin, ownStayTimes }] }
let building = null; // { version, promise }
const pages = new Map(); // id or web address → { at, json }

const invalidate = () => {
  version += 1;
  catalog = null;
  pages.clear();
};

// Case- and accent-insensitive, like the database's own comparison.
const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const build = async () => {
  const builtFor = version;
  // Pro owners' homestays first (featured placement), then newest.
  const order = await Homestay.findAll({
    where: Homestay.publicWhere(),
    attributes: ['id'],
    include: [{ model: User, as: 'owner', attributes: [] }],
    order: [[{ model: User, as: 'owner' }, 'plan', 'DESC'], ['createdAt', 'DESC'], ['id', 'ASC']],
    raw: true,
  });
  const cards = [];
  // In chunks, so other requests get their turn in between.
  for (let i = 0; i < order.length; i += CHUNK) {
    const ids = order.slice(i, i + CHUNK).map((r) => r.id);
    // eslint-disable-next-line no-await-in-loop
    const rows = await Homestay.findAll({
      where: Homestay.publicWhere({ id: ids }),
      // Cards show the cover photo only: skip the long description and gallery.
      attributes: { exclude: ['description', 'images'] },
      include: [{ model: User, as: 'owner', attributes: ['id', 'plan'] }],
    });
    const byId = new Map(rows.map((h) => [h.id, h]));
    const entries = ids.filter((id) => byId.has(id)).map((id) => ({ homestay: byId.get(id), json: byId.get(id).toPublicJSON() }));
    // eslint-disable-next-line no-await-in-loop
    await discountService.attachGuestPricing(entries);
    entries.forEach(({ homestay, json }) =>
      cards.push({
        json,
        text: `${normalize(json.title)}\n${normalize(json.address)}`,
        dayPrice: Number(json.dayPrice),
        hasPin: !!json.location,
        ownStayTimes: homestay.stayTimes, // null = the common times
      })
    );
  }
  const built = { version: builtFor, at: Date.now(), cards };
  // Something was saved meanwhile: use this answer once, don't keep it.
  if (builtFor === version) catalog = built;
  return built;
};

const rebuild = () => {
  if (!building || building.version !== version) {
    const run = { version, promise: null };
    run.promise = build().finally(() => {
      if (building === run) building = null;
    });
    building = run;
  }
  return building.promise;
};

/** Cards of every listed homestay, in display order. */
const getCards = async () => {
  const age = catalog ? Date.now() - catalog.at : Infinity;
  if (age < TTL_MS) return catalog.cards;
  if (age < 2 * TTL_MS) {
    // Just past its time: answer now and refresh behind the scenes.
    rebuild().catch((err) => console.error('[catalog] Refresh failed:', err.message));
    return catalog.cards;
  }
  return (await rebuild()).cards;
};

/** Cards whose title or address contains any of the words. */
const matchesSearch = (card, terms) => terms.some((t) => card.text.includes(t));

/** One homestay's public page by id or web address, or null when guests can't open it. */
const getPage = async (key) => {
  const hit = pages.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.json;

  const readAt = version;
  const id = await resolveHomestayId(key);
  const homestay =
    id &&
    (await Homestay.findOne({
      // Same rule as the lists: switched off by an admin, or paused (owner on
      // Basic, not their listed one), is hidden.
      where: Homestay.publicWhere({ id }),
      include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'plan'] }],
    }));
  if (!homestay) return null;
  const json = homestay.toPublicJSON();
  const settings = await settingsService.getAll();
  json.stayTimes = resolveStayTimes(homestay, settings);
  // The nearest offer plus discounted prices for every date that can be
  // booked, so the booking card shows what checkout will charge.
  await discountService.attachGuestPricing([{ json, homestay }], { priceMapDays: settings.bookingWindowDays });

  if (readAt === version) {
    pages.delete(key); // re-insert so Map order stays oldest-first
    pages.set(key, { at: Date.now(), json });
    if (pages.size > MAX_PAGES) pages.delete(pages.keys().next().value);
  }
  return json;
};

// ── Dropping it when something it shows is saved ────────────────────────────
// Inside a transaction, again on commit: a rebuild meanwhile reads old rows.
const onChange = (_record, options = {}) => {
  invalidate();
  if (options.transaction && typeof options.transaction.afterCommit === 'function') options.transaction.afterCommit(invalidate);
};
const onBulkChange = (options) => onChange(null, options);

[Homestay, HomestayDiscount, PlatformDiscount, PlatformDiscountHomestay].forEach((model) => {
  model.addHook('afterSave', onChange);
  model.addHook('afterDestroy', onChange);
  model.addHook('afterBulkCreate', onChange);
  model.addHook('afterBulkUpdate', onBulkChange);
  model.addHook('afterBulkDestroy', onBulkChange);
});
// An owner's plan decides the Pro badge and the order; their name and phone
// are on the page. Guests signing up or editing their profile change nothing.
User.addHook('afterSave', (user, options) => {
  if (user.role === 'owner') onChange(user, options);
});

module.exports = { getCards, getPage, matchesSearch, normalize, invalidate };
