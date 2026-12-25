const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, optionalAuth, blockActingAdmin } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimit');
const { getInvite } = require('../controllers/partnerApplicationController');
const {
  register,
  login,
  googleSignIn,
  getMe,
  updateProfile,
  acceptInvite,
  createHandoff,
  exchangeHandoff,
} = require('../controllers/authController');

const router = express.Router();

const emailRule = body('email')
  .isString()
  .trim()
  .isEmail()
  .withMessage('Enter a valid email address.')
  .customSanitizer((v) => v.toLowerCase());

router.use(['/register', '/login', '/google', '/accept-invite', '/handoff'], authLimiter);

router.post(
  '/register',
  [
    body('fullName').isString().trim().isLength({ min: 1, max: 120 }).withMessage('Full name is required.'),
    emailRule,
    body('phone').isString().notEmpty().withMessage('Phone number is required.'),
    body('password')
      .isString()
      .isLength({ min: 8, max: 72 })
      .withMessage('Password must be 8 to 72 characters.'),
    body('confirmPassword').isString().withMessage('Please confirm your password.'),
  ],
  validate,
  register
);

router.post(
  '/login',
  [emailRule, body('password').isString().notEmpty().withMessage('Password is required.')],
  validate,
  login
);

router.post(
  '/google',
  [body('credential').isString().notEmpty().withMessage('Google credential is required.')],
  validate,
  googleSignIn
);

router.get('/me', protect, getMe);

// Guest site -> owner/admin portal sign-in handoff (one-time code).
router.post('/handoff', protect, blockActingAdmin, createHandoff);
router.post(
  '/handoff/exchange',
  [
    body('code').isString().notEmpty().withMessage('Sign-in code is required.'),
    body('portal').isIn(['owner', 'admin']).withMessage('Unknown portal.'),
  ],
  validate,
  exchangeHandoff
);

// Owner account creation from a partner-approval invite link.
router.get('/invite/:token', getInvite);
router.post(
  '/accept-invite',
  optionalAuth,
  blockActingAdmin,
  [body('token').isString().notEmpty().withMessage('Invite token is required.')],
  validate,
  acceptInvite
);

router.put(
  '/profile',
  protect,
  blockActingAdmin,
  [
    body('fullName').optional().isString().trim().isLength({ max: 120 }),
    body('phone').optional().isString(),
  ],
  validate,
  updateProfile
);

module.exports = router;
