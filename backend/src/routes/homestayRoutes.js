const express = require('express');
const { listHomestays, listMapHomestays, getHomestayById } = require('../controllers/homestayController');
const { getAvailability } = require('../controllers/slotController');

const router = express.Router();

router.get('/', listHomestays);
router.get('/map', listMapHomestays); // before /:id
router.get('/:id/availability', getAvailability);
router.get('/:id', getHomestayById);

module.exports = router;
