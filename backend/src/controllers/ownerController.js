const asyncHandler = require('express-async-handler');
const { success } = require('../utils/apiResponse');
const Homestay = require('../models/Homestay');
const Booking = require('../models/Booking');

const todayStr = () => new Date().toISOString().slice(0, 10);

const startOfWeekStr = () => {
  const d = new Date();
  const day = d.getUTCDay(); // 0 = Sunday
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
};

const startOfMonthStr = () => {
  const d = new Date();
  d.setUTCDate(1);
  return d.toISOString().slice(0, 10);
};

// @route GET /api/owner/dashboard
// @access Private (owner)
// Operational summary only - no revenue, per MVP spec.
const getOwnerDashboard = asyncHandler(async (req, res) => {
  const homestays = await Homestay.find({ owner: req.user._id }).select('_id');
  const homestayIds = homestays.map((h) => h._id);

  const today = todayStr();
  const weekStart = startOfWeekStr();
  const monthStart = startOfMonthStr();

  const activeStatuses = ['confirmed'];

  const [monthlyBookings, weeklyBookings, todaysEntries, upcomingBookings] = await Promise.all([
    Booking.countDocuments({
      homestay: { $in: homestayIds },
      status: { $in: activeStatuses },
      'slots.date': { $gte: monthStart },
    }),
    Booking.countDocuments({
      homestay: { $in: homestayIds },
      status: { $in: activeStatuses },
      'slots.date': { $gte: weekStart },
    }),
    Booking.countDocuments({
      homestay: { $in: homestayIds },
      status: { $in: activeStatuses },
      'slots.date': today,
    }),
    Booking.find({
      homestay: { $in: homestayIds },
      status: { $in: activeStatuses },
      'slots.date': { $gte: today },
    })
      .populate('guest', 'fullName phone')
      .populate('homestay', 'title')
      .sort({ createdAt: -1 })
      .limit(10),
  ]);

  return success(res, 200, 'Dashboard summary fetched.', {
    activeHomestays: homestayIds.length,
    monthlyBookings,
    weeklyBookings,
    todaysEntries,
    upcomingBookings,
  });
});

// @route GET /api/owner/bookings
// @access Private (owner)
// Active (confirmed, not yet completed/cancelled) bookings across all of the owner's homestays.
const getOwnerBookings = asyncHandler(async (req, res) => {
  const homestays = await Homestay.find({ owner: req.user._id }).select('_id');
  const homestayIds = homestays.map((h) => h._id);

  const bookings = await Booking.find({
    homestay: { $in: homestayIds },
    status: 'confirmed',
  })
    .populate('guest', 'fullName phone')
    .populate('homestay', 'title')
    .sort({ createdAt: -1 });

  return success(res, 200, 'Bookings fetched.', bookings);
});

// @route GET /api/owner/bookings/history
// @access Private (owner)
const getOwnerBookingHistory = asyncHandler(async (req, res) => {
  const homestays = await Homestay.find({ owner: req.user._id }).select('_id');
  const homestayIds = homestays.map((h) => h._id);

  const bookings = await Booking.find({
    homestay: { $in: homestayIds },
    status: { $in: ['completed', 'cancelled'] },
  })
    .populate('guest', 'fullName phone')
    .populate('homestay', 'title')
    .sort({ createdAt: -1 });

  return success(res, 200, 'Booking history fetched.', bookings);
});

// @route GET /api/owner/customers
// @access Private (owner)
// Distinct guests who have booked this owner's homestays, with their booking count.
const getOwnerCustomerHistory = asyncHandler(async (req, res) => {
  const homestays = await Homestay.find({ owner: req.user._id }).select('_id');
  const homestayIds = homestays.map((h) => h._id);

  const customers = await Booking.aggregate([
    { $match: { homestay: { $in: homestayIds }, status: { $in: ['confirmed', 'completed'] } } },
    {
      $group: {
        _id: '$guest',
        totalBookings: { $sum: 1 },
        lastBookingAt: { $max: '$createdAt' },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'guest',
      },
    },
    { $unwind: '$guest' },
    {
      $project: {
        _id: 0,
        guestId: '$guest._id',
        fullName: '$guest.fullName',
        phone: '$guest.phone',
        totalBookings: 1,
        lastBookingAt: 1,
      },
    },
    { $sort: { lastBookingAt: -1 } },
  ]);

  return success(res, 200, 'Customer history fetched.', customers);
});

module.exports = {
  getOwnerDashboard,
  getOwnerBookings,
  getOwnerBookingHistory,
  getOwnerCustomerHistory,
};