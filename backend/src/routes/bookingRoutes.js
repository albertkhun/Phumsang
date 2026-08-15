const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const {
  initiateBooking,
  verifyPayment,
  getMyUpcomingBookings,
  getMyBookingHistory,
  cancelBooking,
} = require('../controllers/bookingController');

const router = express.Router();

router.use(protect);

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

router.post(
  '/verify-payment',
  [
    body('bookingId').notEmpty(),
    body('razorpay_order_id').notEmpty(),
    body('razorpay_payment_id').notEmpty(),
    body('razorpay_signature').notEmpty(),
  ],
  validate,
  verifyPayment
);

router.get('/my/upcoming', getMyUpcomingBookings);
router.get('/my/history', getMyBookingHistory);
router.patch('/:bookingId/cancel', cancelBooking);

module.exports = router;
