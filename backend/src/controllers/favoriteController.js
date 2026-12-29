const asyncHandler = require('express-async-handler');
const { UniqueConstraintError } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { Favorite, Homestay } = require('../models');

// @route GET /api/favorites
// @access Private (guest)
// Returns the guest's favorited homestays, most recently saved first.
const listFavorites = asyncHandler(async (req, res) => {
  const favorites = await Favorite.findAll({
    where: { guestId: req.user.id },
    // Cards only: no description or gallery. Homestays guests can't open
    // (switched off or paused) are left out.
    include: [{ model: Homestay, as: 'homestay', where: Homestay.publicWhere(), attributes: { exclude: ['description', 'images'] } }],
    order: [['createdAt', 'DESC']],
  });

  const homestays = favorites.map((f) => f.homestay.toPublicJSON());

  return success(res, 200, 'Favorites fetched.', homestays);
});

// @route GET /api/favorites/ids
// @access Private (guest)
// Lightweight endpoint the UI can use to know which homestay cards to show
// as already-hearted, without fetching full homestay records.
const listFavoriteIds = asyncHandler(async (req, res) => {
  const favorites = await Favorite.findAll({ where: { guestId: req.user.id }, attributes: ['homestayId'] });
  return success(res, 200, 'Favorite IDs fetched.', favorites.map((f) => String(f.homestayId)));
});

// @route POST /api/favorites/:homestayId
// @access Private (guest)
const addFavorite = asyncHandler(async (req, res) => {
  const { homestayId } = req.params;

  const homestay = await Homestay.findByPk(homestayId, { attributes: ['id'] });
  if (!homestay) return failure(res, 404, 'Homestay not found.');

  // Idempotent: already favorited is still a success.
  try {
    await Favorite.findOrCreate({ where: { guestId: req.user.id, homestayId } });
  } catch (err) {
    if (!(err instanceof UniqueConstraintError)) throw err;
  }

  return success(res, 200, 'Added to favorites.', { homestayId });
});

// @route DELETE /api/favorites/:homestayId
// @access Private (guest)
const removeFavorite = asyncHandler(async (req, res) => {
  const { homestayId } = req.params;
  await Favorite.destroy({ where: { guestId: req.user.id, homestayId } });
  return success(res, 200, 'Removed from favorites.', { homestayId });
});

module.exports = { listFavorites, listFavoriteIds, addFavorite, removeFavorite };
