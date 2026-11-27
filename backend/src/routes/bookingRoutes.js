const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { checkoutLimiter } = require('../middleware/rateLimit');
const {
  initiateBooking,
  getBookingById,
  getMyUpcomingBookings,
  getMyBookingHistory,
  cancelBooking,
} = require('../controllers/bookingController');

const router = express.Router();

// Initiate a new booking and receive PayU form params.
// Works logged in (details from the profile) or as a guest (name + phone in the body).
router.post(
  '/initiate',
  checkoutLimiter,
  optionalAuth,
  [
    body('homestayId').notEmpty().withMessage('homestayId is required.'),
    body('slots').isArray({ min: 1 }).withMessage('At least one slot is required.'),
    body('guestCount').isInt({ min: 1 }).withMessage('guestCount must be at least 1.'),
    body('guestName').optional().isString().trim().isLength({ max: 120 }),
    body('contactPhone').optional().isString(),
    body('couponCode').optional({ values: 'falsy' }).isString().trim(),
  ],
  validate,
  initiateBooking
);

// My bookings (must come before /:bookingId to avoid route collision).
router.get('/my/upcoming', protect, getMyUpcomingBookings);
router.get('/my/history', protect, getMyBookingHistory);

// A single booking — success page and booking details page.
// Logged-in owner of the booking, or ?access=<token> for guest bookings.
router.get('/:bookingId', optionalAuth, getBookingById);

// Cancel a booking (logged-in guests only).
router.patch('/:bookingId/cancel', protect, cancelBooking);

module.exports = router;
