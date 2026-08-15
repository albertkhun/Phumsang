const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const {
  sendOtp,
  verifyOtp,
  getMe,
  updateProfile,
} = require('../controllers/authController');

const router = express.Router();

router.post(
  '/send-otp',
  [body('phone').isString().isLength({ min: 10 }).withMessage('Valid phone number required.')],
  validate,
  sendOtp
);

router.post(
  '/verify-otp',
  [
    body('phone').isString().isLength({ min: 10 }).withMessage('Valid phone number required.'),
    body('otp').isString().isLength({ min: 4 }).withMessage('Valid OTP required.'),
  ],
  validate,
  verifyOtp
);

router.get('/me', protect, getMe);

router.put(
  '/profile',
  protect,
  [body('fullName').optional().isString().trim()],
  validate,
  updateProfile
);

module.exports = router;
