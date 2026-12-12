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
  getOwnerBookingById,
  getOwnerCustomerHistory,
  getOwnerCustomerBookings,
  createOfflineBooking,
} = require('../controllers/ownerController');
const {
  listDiscounts,
  createDiscount,
  updateDiscount,
  setDiscountActive,
  deleteDiscount,
} = require('../controllers/discountController');
const { getOwnerReport } = require('../controllers/reportController');
const { getMyApprovedApplication } = require('../controllers/partnerApplicationController');
const { getMySubscription, checkout, setListedHomestay } = require('../controllers/subscriptionController');
const { requirePro, requireCanAddHomestay } = require('../middleware/planMiddleware');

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
  requireCanAddHomestay, // Basic: first homestay only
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

// Discounts: separate Day / Night prices on chosen dates, a range, weekdays or
// always. Managed per homestay; the normal prices stay unchanged.
router.get('/homestays/:id/discounts', listDiscounts);
router.post('/homestays/:id/discounts', createDiscount);
router.put('/homestays/:id/discounts/:discountId', updateDiscount);
router.patch('/homestays/:id/discounts/:discountId/active', setDiscountActive);
router.delete('/homestays/:id/discounts/:discountId', deleteDiscount);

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

// Offline bookings (phone / WhatsApp / walk-in) entered by the owner
router.post(
  '/homestays/:id/offline-bookings',
  [
    body('slots').isArray({ min: 1 }).withMessage('Select at least one date and period.'),
    body('guestName').isString().trim().notEmpty().withMessage('Customer name is required.'),
    body('contactPhone').isString().notEmpty().withMessage('Customer phone number is required.'),
    body('guestCount').isInt({ min: 1 }).withMessage('Number of guests must be at least 1.'),
    body('totalAmount').isFloat({ min: 0 }).withMessage('Enter the total booking amount.'),
    body('advanceAmount').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Advance amount must be 0 or more.'),
    body('channel').optional().isIn(['phone', 'whatsapp', 'walk_in', 'instagram', 'other']).withMessage('Choose how the booking was received.'),
  ],
  validate,
  createOfflineBooking
);

// Bookings / history
router.get('/bookings', getOwnerBookings);
router.get('/bookings/history', getOwnerBookingHistory);
router.get('/bookings/:id', getOwnerBookingById); // after /bookings/history
// Customers and Reports are Pro features (view-only after Pro ends).
router.get('/customers', requirePro, getOwnerCustomerHistory);
router.get('/customers/:key/bookings', requirePro, getOwnerCustomerBookings);

// Reports (JSON, or ?format=xlsx|pdf)
router.get('/reports', requirePro, getOwnerReport);

// Plan & billing: current plan, PayU checkout for 1/3/6/12 months, and the
// Basic plan's one listed homestay.
router.get('/subscription', getMySubscription);
router.post('/subscription/checkout', [body('months').isIn([1, 3, 6, 12, '1', '3', '6', '12'])], validate, checkout);
router.patch('/homestays/:id/listed', setListedHomestay);

// The approved partner application (prefills "Add homestay")
router.get('/application', getMyApprovedApplication);

module.exports = router;