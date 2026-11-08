const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const Homestay = require('../models/Homestay');
const Booking = require('../models/Booking');
const User = require('../models/User');
const PartnerApplication = require('../models/PartnerApplication');
const { computeBookingAmounts } = require('../utils/bookingAmounts');

// @route GET /api/admin/dashboard
// @access Private (admin)
const getAdminDashboard = asyncHandler(async (req, res) => {
  const [totalHomestays, activeHomestays, totalBookings, confirmedBookings, totalUsers, totalOwners, pendingApplications] =
    await Promise.all([
      Homestay.countDocuments(),
      Homestay.countDocuments({ status: 'active' }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'confirmed' }),
      User.countDocuments(),
      User.countDocuments({ role: 'owner' }),
      PartnerApplication.countDocuments({ status: 'pending' }),
    ]);

  return success(res, 200, 'Admin dashboard fetched.', {
    totalHomestays,
    activeHomestays,
    totalBookings,
    confirmedBookings,
    totalUsers,
    totalOwners,
    pendingApplications,
  });
});

// @route GET /api/admin/homestays
// @access Private (admin)
const listAllHomestays = asyncHandler(async (req, res) => {
  const homestays = await Homestay.find().populate('owner', 'fullName phone').sort({ createdAt: -1 });
  return success(res, 200, 'Homestays fetched.', homestays);
});

// @route PATCH /api/admin/homestays/:id/status
// body: { status: 'active' | 'inactive' }
// @access Private (admin)
const setHomestayStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['active', 'inactive'].includes(status)) {
    return failure(res, 400, 'status must be active or inactive.');
  }
  const homestay = await Homestay.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  return success(res, 200, 'Homestay status updated.', homestay);
});

// @route GET /api/admin/bookings
// @access Private (admin)
const listAllBookings = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { status } : {};
  const bookings = await Booking.find(filter)
    .populate('guest', 'fullName phone')
    .populate('homestay', 'title')
    .sort({ createdAt: -1 });
  return success(res, 200, 'Bookings fetched.', bookings);
});

// @route GET /api/admin/bookings/:bookingId   (bookingId = public id, e.g. the one in notifications)
// @access Private (admin)
const getBookingDetails = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingId: req.params.bookingId })
    .populate('guest', 'fullName phone')
    .populate({
      path: 'homestay',
      select: 'title address dayPrice nightPrice owner',
      populate: { path: 'owner', select: 'fullName phone' },
    })
    .lean();
  if (!booking) return failure(res, 404, 'Booking not found.');
  return success(res, 200, 'Booking fetched.', {
    ...booking,
    amounts: computeBookingAmounts(booking, booking.homestay),
  });
});

// @route GET /api/admin/users
// @access Private (admin)
const listUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const filter = role ? { role } : {};
  const users = await User.find(filter).sort({ createdAt: -1 });
  return success(res, 200, 'Users fetched.', users);
});

// @route PATCH /api/admin/users/:id/status
// body: { isActive: boolean }
// @access Private (admin)
const setUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') return failure(res, 400, 'isActive must be a boolean.');
  const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
  if (!user) return failure(res, 404, 'User not found.');
  return success(res, 200, 'User status updated.', user);
});

module.exports = {
  getAdminDashboard,
  listAllHomestays,
  setHomestayStatus,
  listAllBookings,
  getBookingDetails,
  listUsers,
  setUserStatus,
};