const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const Favorite = require('../models/Favorite');
const Homestay = require('../models/Homestay');

// @route GET /api/favorites
// @access Private (guest)
// Returns the guest's favorited homestays, most recently saved first.
const listFavorites = asyncHandler(async (req, res) => {
  const favorites = await Favorite.find({ guest: req.user._id })
    .populate('homestay')
    .sort({ createdAt: -1 });

  // Homestays that were deleted after being favorited leave a null populate -
  // filter those out rather than showing a broken card.
  const homestays = favorites.filter((f) => f.homestay).map((f) => f.homestay);

  return success(res, 200, 'Favorites fetched.', homestays);
});

// @route GET /api/favorites/ids
// @access Private (guest)
// Lightweight endpoint the UI can use to know which homestay cards to show
// as already-hearted, without fetching full homestay documents.
const listFavoriteIds = asyncHandler(async (req, res) => {
  const favorites = await Favorite.find({ guest: req.user._id }).select('homestay');
  return success(res, 200, 'Favorite IDs fetched.', favorites.map((f) => String(f.homestay)));
});

// @route POST /api/favorites/:homestayId
// @access Private (guest)
const addFavorite = asyncHandler(async (req, res) => {
  const { homestayId } = req.params;

  const homestay = await Homestay.findById(homestayId);
  if (!homestay) return failure(res, 404, 'Homestay not found.');

  // Upsert-style: if it's already favorited, just return success idempotently
  // instead of erroring on the unique index.
  await Favorite.findOneAndUpdate(
    { guest: req.user._id, homestay: homestayId },
    { guest: req.user._id, homestay: homestayId },
    { upsert: true, setDefaultsOnInsert: true }
  );

  return success(res, 200, 'Added to favorites.', { homestayId });
});

// @route DELETE /api/favorites/:homestayId
// @access Private (guest)
const removeFavorite = asyncHandler(async (req, res) => {
  const { homestayId } = req.params;
  await Favorite.findOneAndDelete({ guest: req.user._id, homestay: homestayId });
  return success(res, 200, 'Removed from favorites.', { homestayId });
});

module.exports = { listFavorites, listFavoriteIds, addFavorite, removeFavorite };
