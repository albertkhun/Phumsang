const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const {
  initiateBooking,
  getBookingById,
  getMyUpcomingBookings,
  getMyBookingHistory,
  cancelBooking,
} = require('../controllers/bookingController');

const router = express.Router();

// All booking routes require authentication.
router.use(protect);

// Initiate a new booking and receive PayU form params.
router.post(
  '/initiate',
  [
    body('homestayId').notEmpty(),
    body('slots').isArray({ min: 1 }),
    body('guestCount').isInt({ min: 1 }),
    body('contactPhone').notEmpty(),
  ],
  validate,
  initiateBooking
);

// My bookings (must come before /:bookingId to avoid route collision).
router.get('/my/upcoming', getMyUpcomingBookings);
router.get('/my/history', getMyBookingHistory);

// GET a single booking by bookingId — used by the BookingSuccess and BookingDetails pages.
// THIS IS THE ROUTE THAT WAS MISSING — causing the "Route not found" 404 error.
router.get('/:bookingId', getBookingById);

// Cancel a booking.
router.patch('/:bookingId/cancel', cancelBooking);

module.exports = router;
