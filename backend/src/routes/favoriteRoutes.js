const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  listFavorites,
  listFavoriteIds,
  addFavorite,
  removeFavorite,
} = require('../controllers/favoriteController');

const router = express.Router();

router.use(protect);

router.get('/', listFavorites);
router.get('/ids', listFavoriteIds);
router.post('/:homestayId', addFavorite);
router.delete('/:homestayId', removeFavorite);

module.exports = router;
