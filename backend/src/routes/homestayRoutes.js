const express = require('express');
const { listHomestays, getHomestayById } = require('../controllers/homestayController');
const { getAvailability } = require('../controllers/slotController');

const router = express.Router();

router.get('/', listHomestays);
router.get('/:id/availability', getAvailability);
router.get('/:id', getHomestayById);

module.exports = router;
