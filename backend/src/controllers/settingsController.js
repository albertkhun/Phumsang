const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const { success, failure } = require('../utils/apiResponse');
const settingsService = require('../services/settingsService');
const publicCatalog = require('../services/publicCatalog');
const { computePlatformFee, computeOwnerPayout } = require('../utils/bookingAmounts');
const { normalizePhone } = require('../utils/phone');

// Worked example shown next to the fee settings.
const feeExample = (s) => {
  const advance = s.advancePerSlot;
  const fee = computePlatformFee(advance, s);
  return {
    advance,
    platformFee: fee.platformFee,
    gst: fee.platformFeeGst,
    totalFee: fee.totalFee,
    ownerPayout: computeOwnerPayout({ advance, totalFee: fee.totalFee }),
  };
};

// @route GET /api/admin/settings
// @access Private (admin)
const getSettings = asyncHandler(async (req, res) => {
  const s = await settingsService.getAll();
  return success(res, 200, 'Settings fetched.', { ...s, feeExample: feeExample(s) });
});

// @route PUT /api/admin/settings
// @access Private (admin)
const updateSettings = asyncHandler(async (req, res) => {
  const s = await settingsService.update(req.body);
  // Homestay pages show the common check-in / check-out times.
  publicCatalog.invalidate();
  return success(res, 200, 'Settings saved.', { ...s, feeExample: feeExample(s) });
});

// @route PUT /api/admin/profile   body: { fullName?, phone? }
// @access Private (admin)
const updateAdminProfile = asyncHandler(async (req, res) => {
  const { fullName, phone } = req.body;
  if (fullName !== undefined) {
    if (!String(fullName).trim()) return failure(res, 422, 'Full name cannot be empty.');
    req.user.fullName = String(fullName).trim();
  }
  if (phone !== undefined && phone !== '') {
    const normalized = normalizePhone(phone);
    if (!normalized) return failure(res, 422, 'Enter a valid 10-digit mobile number.');
    req.user.phone = normalized;
  }
  await req.user.save();
  return success(res, 200, 'Profile updated.', req.user);
});

// @route PUT /api/admin/password   body: { currentPassword, newPassword, confirmPassword }
// @access Private (admin). Google-only admins can set a first password
// without a current one.
const changeAdminPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  const user = req.user;
  if (user.passwordHash) {
    const ok = await bcrypt.compare(String(currentPassword || ''), user.passwordHash);
    if (!ok) return failure(res, 401, 'Current password is incorrect.');
  }
  if (!newPassword || newPassword.length < 8 || newPassword.length > 72) {
    return failure(res, 422, 'New password must be 8 to 72 characters.');
  }
  if (newPassword !== confirmPassword) return failure(res, 422, 'Passwords do not match.');
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  return success(res, 200, 'Password changed.', { hasPassword: true });
});

module.exports = { getSettings, updateSettings, updateAdminProfile, changeAdminPassword };
