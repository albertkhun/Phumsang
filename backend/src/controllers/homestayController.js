const asyncHandler = require('express-async-handler');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { sequelize, Homestay, User } = require('../models');
const { cloudinary } = require('../config/cloudinary');
const { AMENITIES } = require('../constants/amenities');
const subscriptionService = require('../services/subscriptionService');
const discountService = require('../services/discountService');
const { assignSlug, sameSlug, resolveHomestayId } = require('../services/homestaySlugService');

// The owner's plan only, for the Pro badge and featured ordering.
const proOwner = { model: User, as: 'owner', attributes: ['id', 'plan'] };

// Escapes LIKE wildcards so user input is matched literally.
const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const toNumberOrNull = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// @route GET /api/homestays
// @access Public
// Guest-facing browse/search. Only returns 'active' homestays.
// `search` matches any word against the title or address.
// `sort=random` shuffles on every request and ignores the Pro priority (it is
// for a single page of picks: pages of a random order can overlap).
const listHomestays = asyncHandler(async (req, res) => {
  const { search, minPrice, maxPrice, sort } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));

  const where = Homestay.publicWhere();

  const terms = String(search || '').trim().split(/\s+/).filter(Boolean).slice(0, 10);
  if (terms.length) {
    where[Op.or] = terms.flatMap((t) => {
      const like = { [Op.like]: `%${escapeLike(t)}%` };
      return [{ title: like }, { address: like }];
    });
  }

  const min = toNumberOrNull(minPrice);
  const max = toNumberOrNull(maxPrice);
  if (min !== null || max !== null) {
    where.dayPrice = {};
    if (min !== null) where.dayPrice[Op.gte] = min;
    if (max !== null) where.dayPrice[Op.lte] = max;
  }

  const { rows: homestays, count: total } = await Homestay.findAndCountAll({
    where,
    // Cards show the cover photo only: skip the long description and gallery.
    attributes: { exclude: ['description', 'images'] },
    include: [proOwner],
    distinct: true,
    // Featured placement: Pro owners' homestays first, unless random is asked for.
    order:
      sort === 'random'
        ? Homestay.sequelize.random()
        : [[{ model: User, as: 'owner' }, 'plan', 'DESC'], ['createdAt', 'DESC']],
    offset: (page - 1) * limit,
    limit,
  });

  const json = homestays.map((h) => h.toPublicJSON());
  // Owner discounts: the nearest upcoming offer, for the card.
  await discountService.attachGuestPricing(homestays.map((h, i) => ({ json: json[i], homestay: h })));

  return success(res, 200, 'Homestays fetched.', {
    homestays: json,
    pagination: { page, limit, total },
  });
});

// @route GET /api/homestays/map
// @access Public
// Every active homestay with a map pin, for the guest Explore Map. Not
// paginated (capped as a safety net) and trimmed to what the map card shows.
const MAP_LIMIT = 500;
const listMapHomestays = asyncHandler(async (req, res) => {
  const homestays = await Homestay.findAll({
    where: Homestay.publicWhere({ lat: { [Op.ne]: null }, lng: { [Op.ne]: null } }),
    attributes: ['id', 'title', 'slug', 'address', 'rooms', 'maxGuests', 'dayPrice', 'nightPrice', 'coverImage', 'lat', 'lng'],
    include: [proOwner],
    order: [[{ model: User, as: 'owner' }, 'plan', 'DESC'], ['createdAt', 'DESC']],
    limit: MAP_LIMIT,
  });
  const json = homestays.map((h) => h.toPublicJSON());
  await discountService.attachGuestPricing(homestays.map((h, i) => ({ json: json[i], homestay: h })));
  return success(res, 200, 'Map homestays fetched.', { homestays: json });
});

// @route GET /api/homestays/:id
// @access Public — :id is the homestay's id or its web address, current or old
const getHomestayById = asyncHandler(async (req, res) => {
  const id = await resolveHomestayId(req.params.id);
  const homestay = id && await Homestay.findByPk(id, {
    include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'plan'] }],
  });
  // Paused homestays (owner on Basic, not their listed one) are hidden.
  if (!homestay || homestay.pausedForPlan) return failure(res, 404, 'Homestay not found.');
  const json = homestay.toPublicJSON();
  // Owner discounts: the nearest offer plus per-date discounted prices, so the
  // booking card shows the right price for the selected date.
  await discountService.attachGuestPricing([{ json, homestay }], { priceMap: true });
  return success(res, 200, 'Homestay fetched.', json);
});

// @route GET /api/owner/homestays
// @access Private (owner)
// Owner's own homestay(s) - MVP assumes one homestay per owner but supports many.
const getMyHomestays = asyncHandler(async (req, res) => {
  const homestays = await Homestay.findAll({ where: { ownerId: req.user.id }, order: [['createdAt', 'DESC']] });
  const json = homestays.map((h) => h.toJSON());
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
  try {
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
  deleteHomestayImage,
};