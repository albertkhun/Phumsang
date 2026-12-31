const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { sequelize, Homestay } = require('../models');
const { cloudinary } = require('../config/cloudinary');
const { AMENITIES } = require('../constants/amenities');
const subscriptionService = require('../services/subscriptionService');
const discountService = require('../services/discountService');
const publicCatalog = require('../services/publicCatalog');
const slotService = require('../services/slotService');
const settingsService = require('../services/settingsService');
const { parseStayTimes, parseOwnStayTimes, resolveStayTimes, isBookingClosed } = require('../utils/stayTimes');
const { assignSlug, sameSlug } = require('../services/homestaySlugService');
const { isValidDate, todayIST } = require('../utils/dates');

const toNumberOrNull = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// `count` random items, without changing the list.
const pickRandom = (list, count) => {
  const pool = [...list];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i += 1) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
};

// @route GET /api/homestays?search=&minPrice=&maxPrice=&date=&types=&sort=&page=&limit=
// @access Public
// Guest-facing browse/search. Only returns 'active' homestays, Pro owners'
// first (featured placement), then newest.
// `search` matches any word against the title or address.
// `date` keeps only homestays free that day: for every stay in `types`
// ('day', 'night' or 'day,night'), or for at least one when types is empty.
// A stay too close to its check-in to be booked online is not free.
// `sort=random` shuffles on every request and ignores the Pro priority (it is
// for a single page of picks: pages of a random order can overlap).
const listHomestays = asyncHandler(async (req, res) => {
  const { search, minPrice, maxPrice, sort, date } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  if (date && !isValidDate(date)) return failure(res, 400, 'date must be a valid YYYY-MM-DD date.');

  let cards = await publicCatalog.getCards();

  const terms = publicCatalog.normalize(search).trim().split(/\s+/).filter(Boolean).slice(0, 10);
  if (terms.length) cards = cards.filter((c) => publicCatalog.matchesSearch(c, terms));

  const min = toNumberOrNull(minPrice);
  const max = toNumberOrNull(maxPrice);
  if (min !== null) cards = cards.filter((c) => c.dayPrice >= min);
  if (max !== null) cards = cards.filter((c) => c.dayPrice <= max);

  if (date) {
    // A past date has nothing left to book.
    const taken = date < todayIST() ? null : await slotService.getTakenOn(date);
    const wanted = String(req.query.types || '').split(',').filter((t) => ['day', 'night'].includes(t));
    const settings = await settingsService.getAll();
    const now = Date.now();
    cards = !taken
      ? []
      : cards.filter((c) => {
          const times = resolveStayTimes({ stayTimes: c.ownStayTimes }, settings);
          const isFree = (period) => !taken.get(c.json.id)?.has(period) && !isBookingClosed({ date, period }, times, now);
          return wanted.length ? wanted.every(isFree) : isFree('day') || isFree('night');
        });
  }

  const total = cards.length;
  const shown = sort === 'random' ? pickRandom(cards, limit) : cards.slice((page - 1) * limit, page * limit);
  return success(res, 200, 'Homestays fetched.', {
    homestays: shown.map((c) => c.json),
    pagination: { page, limit, total },
  });
});

// @route GET /api/homestays/map
// @access Public
// Every active homestay with a map pin, for the guest Explore Map. Not
// paginated (capped as a safety net) and trimmed to what the map card shows.
const MAP_LIMIT = 2000;
const MAP_FIELDS = ['_id', 'id', 'title', 'slug', 'address', 'location', 'rooms', 'maxGuests', 'dayPrice', 'nightPrice', 'coverImage', 'isPro', 'offer'];
// The response text for the current cards: it is the largest one guests load
// and the same for everybody.
let mapBody = { cards: null, text: '' };
const listMapHomestays = asyncHandler(async (req, res) => {
  const cards = await publicCatalog.getCards();
  if (mapBody.cards !== cards) {
    const homestays = cards
      .filter((c) => c.hasPin)
      .slice(0, MAP_LIMIT)
      .map(({ json }) => Object.fromEntries(MAP_FIELDS.map((f) => [f, json[f]])));
    mapBody = { cards, text: JSON.stringify({ success: true, message: 'Map homestays fetched.', data: { homestays } }) };
  }
  return res.status(200).type('json').send(mapBody.text);
});

// @route GET /api/homestays/:id
// @access Public — :id is the homestay's id or its web address, current or old
const getHomestayById = asyncHandler(async (req, res) => {
  const json = await publicCatalog.getPage(req.params.id);
  if (!json) return failure(res, 404, 'Homestay not found.');
  return success(res, 200, 'Homestay fetched.', json);
});

// @route GET /api/owner/homestays
// @access Private (owner)
// Owner's own homestay(s) - MVP assumes one homestay per owner but supports many.
const getMyHomestays = asyncHandler(async (req, res) => {
  const homestays = await Homestay.findAll({ where: { ownerId: req.user.id }, order: [['createdAt', 'DESC']] });
  const settings = await settingsService.getAll();
  const json = homestays.map((h) => ({ ...h.toJSON(), stayTimes: resolveStayTimes(h, settings) }));
  // Discounted prices per date, so manual-booking forms can suggest the right total.
  await discountService.attachOwnerPricing(homestays.map((h, i) => ({ json: json[i], homestay: h })));
  return success(res, 200, 'Your homestays fetched.', json);
});

// @route POST /api/owner/homestays
// @access Private (owner)
const createHomestay = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    address,
    lat,
    lng,
    rooms,
    maxGuests,
    dayPrice,
    nightPrice,
    amenities,
    kitchenCharge,
    boatPickupCharge,
    contactName,
    contactPhone,
    stayTimes,
  } = req.body;

  const coverFile = req.files?.coverImage?.[0];
  const galleryFiles = req.files?.galleryImages || [];

  if (!coverFile) {
    await discardUploads(req.files);
    return failure(res, 422, 'Cover photo is required.');
  }
  if (galleryFiles.length < 1 || galleryFiles.length > 20) {
    await discardUploads(req.files);
    return failure(res, 422, 'Gallery must contain between 1 and 20 photos.');
  }

  let numbers;
  let ownStayTimes = null; // the common ones
  try {
    if (stayTimes !== undefined) ownStayTimes = parseOwnStayTimes(stayTimes, await settingsService.getAll());
    numbers = {
      rooms: parseOptionalCount(rooms, 'Number of rooms'),
      maxGuests: parseOptionalCount(maxGuests, 'Maximum guests'),
      dayPrice: parsePrice(dayPrice, 'Day stay price'),
      nightPrice: parsePrice(nightPrice, 'Night stay price'),
      kitchenCharge: parseCharge(kitchenCharge, 'Kitchen charge'),
      boatPickupCharge: parseCharge(boatPickupCharge, 'Boat pickup charge'),
    };
  } catch (err) {
    await discardUploads(req.files);
    return failure(res, err.statusCode || 400, err.message);
  }

  // Basic owners can only add their first homestay (requireCanAddHomestay);
  // this is a safety net so a Basic owner never has two listed at once.
  const pausedForPlan = await subscriptionService.newHomestayPaused(req.user);

  const values = {
    ownerId: req.user.id,
    pausedForPlan,
    title: String(title).trim(),
    description: textOrNull(description),
    address,
    lat: toNumberOrNull(lat),
    lng: toNumberOrNull(lng),
    ...numbers,
    amenities: parseAmenities(amenities),
    coverImage: { url: coverFile.path, publicId: coverFile.filename },
    images: galleryFiles.map((f) => ({ url: f.path, publicId: f.filename })),
    contactName: String(contactName).trim(),
    contactPhone: String(contactPhone).trim(),
    stayTimes: ownStayTimes,
  };
  const homestay = await sequelize.transaction(async (transaction) => {
    const created = await Homestay.create(values, { transaction });
    await assignSlug(created, transaction);
    return created.save({ transaction });
  });

  return success(
    res,
    201,
    pausedForPlan
      ? 'Homestay saved. It is not listed on phumsang.in yet — the Basic plan lists one homestay. Upgrade to Pro to list them all.'
      : 'Homestay created.',
    homestay
  );
});

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

// Validated numbers for prices and capacity. Throws a 400 with a readable
// message, so nothing is saved (and no photo is touched) on bad input.
const parseCount = (value, label) => {
  const n = Number(String(value).trim());
  if (String(value).trim() === '' || !Number.isInteger(n) || n < 1) {
    throw httpError(400, `${label} must be a whole number of at least 1.`);
  }
  return n;
};
// Optional counts (rooms, max guests): blank means not set (null).
const parseOptionalCount = (value, label) => {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  return parseCount(value, label);
};
// Optional text (description): blank means not set (null).
const textOrNull = (value) => {
  const text = value === undefined || value === null ? '' : String(value).trim();
  return text || null;
};
const parsePrice = (value, label) => {
  const n = Number(String(value).trim());
  if (String(value).trim() === '' || !Number.isFinite(n) || n <= 0) {
    throw httpError(400, `${label} must be more than ₹0.`);
  }
  return n;
};
// Optional extra charges: blank means none (₹0).
const parseCharge = (value, label) => {
  if (value === null || String(value).trim() === '') return 0;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) throw httpError(400, `${label} must be ₹0 or more.`);
  return n;
};

// Photos multer already uploaded to Cloudinary for a request that was then
// rejected — remove them so they don't pile up unreferenced.
const discardUploads = async (files) => {
  const uploaded = [...(files?.coverImage || []), ...(files?.galleryImages || [])];
  await Promise.all(
    uploaded.map((f) =>
      cloudinary.uploader.destroy(f.filename).catch((err) => console.warn('[cloudinary] cleanup failed:', f.filename, err.message))
    )
  );
};

// Applies an edit (JSON fields and optional new photos) to a homestay.
// Shared by the owner portal and admin Homestay Management. Everything is
// validated before anything changes; the replaced cover photo is deleted
// from Cloudinary only after the new one is saved.
// allowStatus: only admins may show/hide a listing (owners must not be able
// to undo an admin's Deactivate).
const applyHomestayUpdate = async (homestay, body, files, { allowStatus = false } = {}) => {
  const {
    title,
    description,
    address,
    lat,
    lng,
    rooms,
    maxGuests,
    dayPrice,
    nightPrice,
    amenities,
    kitchenCharge,
    boatPickupCharge,
    contactName,
    contactPhone,
    stayTimes,
    status,
  } = body;

  try {
    const changes = {};
    if (title !== undefined) {
      changes.title = String(title).trim();
      if (!changes.title) throw httpError(400, 'Homestay name is required.');
    }
    if (description !== undefined) changes.description = textOrNull(description);
    if (address !== undefined) changes.address = address;
    if (lat !== undefined && lng !== undefined) {
      changes.lat = toNumberOrNull(lat);
      changes.lng = toNumberOrNull(lng);
    }
    if (rooms !== undefined) changes.rooms = parseOptionalCount(rooms, 'Number of rooms');
    if (maxGuests !== undefined) changes.maxGuests = parseOptionalCount(maxGuests, 'Maximum guests');
    if (dayPrice !== undefined) changes.dayPrice = parsePrice(dayPrice, 'Day stay price');
    if (nightPrice !== undefined) changes.nightPrice = parsePrice(nightPrice, 'Night stay price');
    if (amenities !== undefined) changes.amenities = parseAmenities(amenities);
    if (kitchenCharge !== undefined) changes.kitchenCharge = parseCharge(kitchenCharge, 'Kitchen charge');
    if (boatPickupCharge !== undefined) changes.boatPickupCharge = parseCharge(boatPickupCharge, 'Boat pickup charge');
    if (contactName !== undefined) changes.contactName = String(contactName).trim();
    if (contactPhone !== undefined) changes.contactPhone = String(contactPhone).trim();
    if (stayTimes !== undefined) changes.stayTimes = parseOwnStayTimes(stayTimes, await settingsService.getAll());
    if (allowStatus && status !== undefined) {
      if (!['active', 'inactive'].includes(status)) throw httpError(400, 'status must be active or inactive.');
      changes.status = status;
    }

    const coverFile = files?.coverImage?.[0];
    const galleryFiles = files?.galleryImages || [];

    // Gallery photos the owner removed in this edit. Only this homestay's own
    // photos count: public IDs are visible in every image URL.
    const removedIds = new Set(parseIdList(body.removedImages));
    const removedImages = (homestay.images || []).filter((img) => removedIds.has(img.publicId));

    // JSON columns: always assign a new array so the change is detected.
    const images = [
      ...(homestay.images || []).filter((img) => !removedIds.has(img.publicId)),
      ...galleryFiles.map((f) => ({ url: f.path, publicId: f.filename })),
    ];
    if (images.length < 1) throw httpError(422, 'Gallery must contain at least 1 photo.');
    if (images.length > 20) {
      throw httpError(422, `Gallery can have at most 20 photos. This would make ${images.length}.`);
    }
    changes.images = images;

    const oldCoverPublicId = coverFile ? homestay.coverImage?.publicId : null;
    if (coverFile) changes.coverImage = { url: coverFile.path, publicId: coverFile.filename };

    const renamed = changes.title !== undefined && !sameSlug(changes.title, homestay.title);
    homestay.set(changes);
    await sequelize.transaction(async (transaction) => {
      // A new name gets a new web address; the old one keeps working.
      if (renamed || !homestay.slug) await assignSlug(homestay, transaction);
      await homestay.save({ transaction });
    });

    // Only now is the old cover unreferenced.
    if (oldCoverPublicId && oldCoverPublicId !== changes.coverImage.publicId) {
      await cloudinary.uploader
        .destroy(oldCoverPublicId)
        .catch((err) => console.warn('[cloudinary] old cover delete failed:', oldCoverPublicId, err.message));
    }
    await Promise.all(
      removedImages.map((img) =>
        cloudinary.uploader
          .destroy(img.publicId)
          .catch((err) => console.warn('[cloudinary] gallery photo delete failed:', img.publicId, err.message))
      )
    );
    return homestay;
  } catch (err) {
    await discardUploads(files);
    throw err;
  }
};

// @route PUT /api/owner/homestays/:id
// @access Private (owner - must own the homestay)
const updateHomestay = asyncHandler(async (req, res) => {
  const homestay = await Homestay.findByPk(req.params.id);
  if (!homestay || homestay.ownerId !== req.user.id) {
    await discardUploads(req.files);
    return homestay ? failure(res, 403, 'You do not own this homestay.') : failure(res, 404, 'Homestay not found.');
  }
  await applyHomestayUpdate(homestay, req.body, req.files, { allowStatus: false });
  return success(res, 200, 'Homestay updated.', homestay);
});

// @route PUT /api/admin/homestays/:id
// @access Private (admin) — edit any listing if necessary
const adminUpdateHomestay = asyncHandler(async (req, res) => {
  const homestay = await Homestay.findByPk(req.params.id);
  if (!homestay) {
    await discardUploads(req.files);
    return failure(res, 404, 'Homestay not found.');
  }
  await applyHomestayUpdate(homestay, req.body, req.files, { allowStatus: true });
  return success(res, 200, 'Homestay updated.', homestay);
});

// @route PATCH /api/admin/homestays/:id/stay-times
// body: { stayTimes: { dayCheckIn, dayCheckOut, nightCheckIn, nightCheckOut } | null }
// @access Private (admin)
// This homestay's own check-in / check-out times; null goes back to the
// common ones. Owners set theirs in the homestay form (updateHomestay).
const setHomestayStayTimes = asyncHandler(async (req, res) => {
  if (req.body.stayTimes === undefined) return failure(res, 422, 'Enter all four check-in and check-out times.');
  const stayTimes = req.body.stayTimes === null ? null : parseStayTimes(req.body.stayTimes);
  const homestay = await Homestay.findByPk(req.params.id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  await homestay.update({ stayTimes });
  return success(res, 200, stayTimes ? 'Times saved for this homestay.' : 'This homestay uses the default times again.', homestay);
});

// @route DELETE /api/owner/homestays/:id/images/:publicId
// @access Private (owner)
// Removes a gallery photo only. The cover photo is replaced via updateHomestay.
const deleteHomestayImage = asyncHandler(async (req, res) => {
  const { id, publicId } = req.params;
  const homestay = await Homestay.findByPk(id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  if (homestay.ownerId !== req.user.id) {
    return failure(res, 403, 'You do not own this homestay.');
  }

  const decodedPublicId = decodeURIComponent(publicId);

  // Only photos of THIS homestay's gallery may be deleted — public IDs are
  // visible in every image URL, so never pass an arbitrary one to Cloudinary.
  if (!(homestay.images || []).some((img) => img.publicId === decodedPublicId)) {
    return failure(res, 404, 'Photo not found in this homestay\'s gallery.');
  }
  if (homestay.images.length <= 1) {
    return failure(res, 422, 'Gallery must contain at least 1 photo.');
  }

  homestay.images = homestay.images.filter((img) => img.publicId !== decodedPublicId);
  await homestay.save();
  await cloudinary.uploader
    .destroy(decodedPublicId)
    .catch((err) => console.warn('[cloudinary] gallery photo delete failed:', decodedPublicId, err.message));

  return success(res, 200, 'Image removed.', homestay);
});

// A JSON array of strings sent as a form field; anything else is an empty list.
function parseIdList(value) {
  try {
    const list = JSON.parse(value);
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

function parseAmenities(value) {
  let list = [];
  if (Array.isArray(value)) {
    list = value;
  } else if (typeof value === 'string' && value.trim().length > 0) {
    try {
      const parsed = JSON.parse(value);
      list = Array.isArray(parsed) ? parsed : [value];
    } catch {
      list = [value];
    }
  }
  return list.filter((item) => AMENITIES.includes(item));
}

module.exports = {
  listHomestays,
  listMapHomestays,
  getHomestayById,
  getMyHomestays,
  createHomestay,
  updateHomestay,
  adminUpdateHomestay,
  setHomestayStayTimes,
  deleteHomestayImage,
};