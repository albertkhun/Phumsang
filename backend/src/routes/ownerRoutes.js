const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, requireApprovedOwner } = require('../middleware/authMiddleware');
const { makeUploader } = require('../config/cloudinary');
const {
  getMyHomestays,
  createHomestay,
  updateHomestay,
  deleteHomestayImage,
} = require('../controllers/homestayController');
const {
  getOwnerCalendar,
  updateOwnerSlot,
} = require('../controllers/slotController');
const {
  getOwnerDashboard,
  getOwnerBookings,
  getOwnerBookingHistory,
  getOwnerCustomerHistory,
} = require('../controllers/ownerController');

const router = express.Router();

// Cover photo (single, required) and gallery photos (5-20) are uploaded as
// two distinct fields so they can be stored separately, per the Step 6
// wizard requirements.
const uploadHomestayImages = makeUploader('homestays').fields([
  { name: 'coverImage', maxCount: 1 },
  { name: 'galleryImages', maxCount: 20 },
]);

// All owner routes require a logged-in, approved owner.
router.use(protect, requireApprovedOwner);

// Dashboard
router.get('/dashboard', getOwnerDashboard);

// Homestay management
router.get('/homestays', getMyHomestays);
router.post(
  '/homestays',
  uploadHomestayImages,
  [
    body('title').notEmpty().withMessage('Homestay name is required.'),
    body('description').notEmpty().withMessage('Description is required.'),
    body('address').notEmpty().withMessage('Address / village is required.'),
    body('lat').notEmpty().withMessage('Map pin latitude is required.'),
    body('lng').notEmpty().withMessage('Map pin longitude is required.'),
    body('rooms').isInt({ min: 1 }).withMessage('Number of rooms must be at least 1.'),
    body('maxGuests').isInt({ min: 1 }).withMessage('Maximum guests must be at least 1.'),
    body('dayPrice').isNumeric().withMessage('Day stay price must be a number.'),
    body('nightPrice').isNumeric().withMessage('Night stay price must be a number.'),
    body('contactName').notEmpty().withMessage('Owner name is required.'),
    body('contactPhone').notEmpty().withMessage('Contact number is required.'),
  ],
  validate,
  createHomestay
);
router.put('/homestays/:id', uploadHomestayImages, updateHomestay);
router.delete('/homestays/:id/images/:publicId', deleteHomestayImage);

// Calendar
router.get('/homestays/:id/calendar', getOwnerCalendar);
router.patch(
  '/homestays/:id/calendar',
  [
    body('date').notEmpty(),
    body('period').isIn(['day', 'night']),
    body('status').isIn(['available', 'booked', 'closed']),
  ],
  validate,
  updateOwnerSlot
);

// Bookings / history
router.get('/bookings', getOwnerBookings);
router.get('/bookings/history', getOwnerBookingHistory);
router.get('/customers', getOwnerCustomerHistory);

module.exports = router;