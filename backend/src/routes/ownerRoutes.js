const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, requireApprovedOwner, blockActingAdmin } = require('../middleware/authMiddleware');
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
  checkInOwnerBooking,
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
  listPlatformDiscounts,
} = require('../controllers/discountController');
const { getOwnerReport } = require('../controllers/reportController');
const { getMyApprovedApplication } = require('../controllers/partnerApplicationController');
const { getMySubscription, checkout, setListedHomestay } = require('../controllers/subscriptionController');
const { requirePro, requireCanAddHomestay } = require('../middleware/planMiddleware');

const router = express.Router();

// Cover photo (single, required) and gallery photos (1-20) are uploaded as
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
    body('address').notEmpty().withMessage('Address / village is required.'),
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
// Phumsang offers (admin discounts) covering the homestay, read-only.
router.get('/homestays/:id/platform-discounts', listPlatformDiscounts);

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

// Offline bookings (phone / WhatsApp / walk-in) entered by the owner. Only the
// slots are required; the rest is checked when it is filled in.
router.post(
  '/homestays/:id/offline-bookings',
  [
    body('slots').isArray({ min: 1 }).withMessage('Select at least one date and period.'),
    body('guestName').optional({ values: 'falsy' }).isString().trim().isLength({ max: 120 }).withMessage('Customer name can have at most 120 letters.'),
    body('contactPhone').optional({ values: 'falsy' }).isString().withMessage('Enter a valid 10-digit mobile number.'),
    body('guestCount').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Number of guests must be at least 1.'),
    body('totalAmount').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Total amount must be 0 or more.'),
    body('advanceAmount').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Advance amount must be 0 or more.'),
    body('channel').optional({ values: 'falsy' }).isIn(['phone', 'whatsapp', 'walk_in', 'instagram', 'other']).withMessage('Choose how the booking was received.'),
  ],
  validate,
  createOfflineBooking
);

// Bookings / history
router.get('/bookings', getOwnerBookings);
router.get('/bookings/history', getOwnerBookingHistory);
router.get('/bookings/:id', getOwnerBookingById); // after /bookings/history
// Guest arrival: scan the ticket QR or enter the booking ID; completes the stay.
router.post('/bookings/:id/check-in', checkInOwnerBooking);
// Customers and Reports are Pro features (view-only after Pro ends).
router.get('/customers', requirePro, getOwnerCustomerHistory);
router.get('/customers/:key/bookings', requirePro, getOwnerCustomerBookings);

// Reports (JSON, or ?format=xlsx|pdf)
router.get('/reports', requirePro, getOwnerReport);

// Plan & billing: current plan, PayU checkout for 1/3/6/12 months, and the
// Basic plan's one listed homestay.
router.get('/subscription', getMySubscription);
router.post('/subscription/checkout', blockActingAdmin, [body('months').isIn([1, 3, 6, 12, '1', '3', '6', '12'])], validate, checkout);
router.patch('/homestays/:id/listed', setListedHomestay);

// The approved partner application (prefills "Add homestay")
router.get('/application', getMyApprovedApplication);

module.exports = router;