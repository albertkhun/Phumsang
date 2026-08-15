const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const Homestay = require('../models/Homestay');
const { cloudinary } = require('../config/cloudinary');
const { AMENITIES } = require('../constants/amenities');

// @route GET /api/homestays
// @access Public
// Guest-facing browse/search. Only returns 'active' homestays.
const listHomestays = asyncHandler(async (req, res) => {
  const { search, minPrice, maxPrice, page = 1, limit = 12 } = req.query;

  const filter = { status: 'active' };

  if (search) {
    filter.$text = { $search: search };
  }
  if (minPrice || maxPrice) {
    filter.dayPrice = {};
    if (minPrice) filter.dayPrice.$gte = Number(minPrice);
    if (maxPrice) filter.dayPrice.$lte = Number(maxPrice);
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [homestays, total] = await Promise.all([
    Homestay.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Homestay.countDocuments(filter),
  ]);

  return success(res, 200, 'Homestays fetched.', {
    homestays,
    pagination: { page: Number(page), limit: Number(limit), total },
  });
});

// @route GET /api/homestays/:id
// @access Public
const getHomestayById = asyncHandler(async (req, res) => {
  const homestay = await Homestay.findById(req.params.id).populate('owner', 'fullName phone');
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  return success(res, 200, 'Homestay fetched.', homestay);
});

// @route GET /api/owner/homestays
// @access Private (owner)
// Owner's own homestay(s) - MVP assumes one homestay per owner but supports many.
const getMyHomestays = asyncHandler(async (req, res) => {
  const homestays = await Homestay.find({ owner: req.user._id }).sort({ createdAt: -1 });
  return success(res, 200, 'Your homestays fetched.', homestays);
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
    return failure(res, 422, 'Cover photo is required.');
  }
  if (galleryFiles.length < 5 || galleryFiles.length > 20) {
    return failure(res, 422, 'Gallery must contain between 5 and 20 photos.');
  }

  const parsedAmenities = parseAmenities(amenities);

  const homestay = await Homestay.create({
    owner: req.user._id,
    title,
    description,
    address,
    location: { lat: Number(lat), lng: Number(lng) },
    rooms: Number(rooms),
    maxGuests: Number(maxGuests),
    dayPrice: Number(dayPrice),
    nightPrice: Number(nightPrice),
    amenities: parsedAmenities,
    kitchenCharge: kitchenCharge ? Number(kitchenCharge) : 0,
    boatPickupCharge: boatPickupCharge ? Number(boatPickupCharge) : 0,
    coverImage: { url: coverFile.path, publicId: coverFile.filename },
    images: galleryFiles.map((f) => ({ url: f.path, publicId: f.filename })),
    contactName,
    contactPhone,
  });

  return success(res, 201, 'Homestay created.', homestay);
});

// @route PUT /api/owner/homestays/:id
// @access Private (owner - must own the homestay)
const updateHomestay = asyncHandler(async (req, res) => {
  const homestay = await Homestay.findById(req.params.id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  if (String(homestay.owner) !== String(req.user._id)) {
    return failure(res, 403, 'You do not own this homestay.');
  }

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
  } = req.body;

  if (title !== undefined) homestay.title = title;
  if (description !== undefined) homestay.description = description;
  if (address !== undefined) homestay.address = address;
  if (lat !== undefined && lng !== undefined) homestay.location = { lat: Number(lat), lng: Number(lng) };
  if (rooms !== undefined) homestay.rooms = Number(rooms);
  if (maxGuests !== undefined) homestay.maxGuests = Number(maxGuests);
  if (dayPrice !== undefined) homestay.dayPrice = Number(dayPrice);
  if (nightPrice !== undefined) homestay.nightPrice = Number(nightPrice);
  if (amenities !== undefined) homestay.amenities = parseAmenities(amenities);
  if (kitchenCharge !== undefined) homestay.kitchenCharge = Number(kitchenCharge) || 0;
  if (boatPickupCharge !== undefined) homestay.boatPickupCharge = Number(boatPickupCharge) || 0;
  if (contactName !== undefined) homestay.contactName = contactName;
  if (contactPhone !== undefined) homestay.contactPhone = contactPhone;
  if (status !== undefined) homestay.status = status;

  const coverFile = req.files?.coverImage?.[0];
  const galleryFiles = req.files?.galleryImages || [];

  if (coverFile) {
    if (homestay.coverImage?.publicId) {
      await cloudinary.uploader.destroy(homestay.coverImage.publicId);
    }
    homestay.coverImage = { url: coverFile.path, publicId: coverFile.filename };
  }

  if (galleryFiles.length > 0) {
    const newImages = galleryFiles.map((f) => ({ url: f.path, publicId: f.filename }));
    homestay.images.push(...newImages);
  }

  if (homestay.images.length < 5 || homestay.images.length > 20) {
    return failure(res, 422, 'Gallery must contain between 5 and 20 photos.');
  }

  await homestay.save();
  return success(res, 200, 'Homestay updated.', homestay);
});

// @route DELETE /api/owner/homestays/:id/images/:publicId
// @access Private (owner)
// Removes a gallery photo only. The cover photo is replaced via updateHomestay.
const deleteHomestayImage = asyncHandler(async (req, res) => {
  const { id, publicId } = req.params;
  const homestay = await Homestay.findById(id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  if (String(homestay.owner) !== String(req.user._id)) {
    return failure(res, 403, 'You do not own this homestay.');
  }

  const decodedPublicId = decodeURIComponent(publicId);

  if (homestay.images.length <= 5) {
    return failure(res, 422, 'Gallery must contain at least 5 photos.');
  }

  await cloudinary.uploader.destroy(decodedPublicId);
  homestay.images = homestay.images.filter((img) => img.publicId !== decodedPublicId);
  await homestay.save();

  return success(res, 200, 'Image removed.', homestay);
});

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
  getHomestayById,
  getMyHomestays,
  createHomestay,
  updateHomestay,
  deleteHomestayImage,
};