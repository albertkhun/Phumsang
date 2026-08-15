const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const { signToken } = require('../utils/jwt');
const otpService = require('../services/otpService');
const User = require('../models/User');

// @route POST /api/auth/send-otp
// @access Public
const sendOtp = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  if (!phone) return failure(res, 400, 'Phone number is required.');

  const result = await otpService.sendOtp(phone);

  return success(res, 200, 'OTP sent successfully.', result);
});

// @route POST /api/auth/verify-otp
// @access Public
// Verifies OTP, then logs in an existing user or auto-registers a new Guest.
const verifyOtp = asyncHandler(async (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp) return failure(res, 400, 'Phone number and OTP are required.');

  const isValid = await otpService.verifyOtp(phone, otp);
  if (!isValid) return failure(res, 400, 'Invalid or expired OTP.');

  let user = await User.findOne({ phone });
  let isNewUser = false;

  if (!user) {
    user = await User.create({ phone, role: 'guest' });
    isNewUser = true;
  }

  if (!user.isActive) {
    return failure(res, 403, 'This account has been deactivated.');
  }

  const token = signToken({ id: user._id, role: user.role });

  return success(res, 200, isNewUser ? 'Account created and logged in.' : 'Logged in successfully.', {
    token,
    isNewUser,
    user: {
      id: user._id,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      isApprovedOwner: user.isApprovedOwner,
    },
  });
});

// @route GET /api/auth/me
// @access Private
const getMe = asyncHandler(async (req, res) => {
  const user = req.user;
  return success(res, 200, 'Current user fetched.', {
    id: user._id,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    isApprovedOwner: user.isApprovedOwner,
  });
});

// @route PUT /api/auth/profile
// @access Private
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName } = req.body;
  const user = req.user;

  if (fullName !== undefined) user.fullName = fullName;
  await user.save();

  return success(res, 200, 'Profile updated.', {
    id: user._id,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
  });
});

module.exports = { sendOtp, verifyOtp, getMe, updateProfile };
