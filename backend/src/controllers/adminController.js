const asyncHandler = require('express-async-handler');
const { Op, literal } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { Homestay, Booking, User, PartnerApplication } = require('../models');
const { include, idsWithSlotDate, idsWithSlotBetween } = require('../services/bookingService');
const { computeBookingAmounts, summarizeStay } = require('../utils/bookingAmounts');
const templates = require('../services/messageTemplates');
const settingsService = require('../services/settingsService');
const { createHandoffCode } = require('../services/sessionHandoff');
const { pageOf } = require('../utils/paging');
const { isValidDate, todayIST, startOfMonth, endOfMonth } = require('../utils/dates');

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const like = (q) => ({ [Op.like]: `%${escapeLike(q)}%` });


const bookingListIncludes = () => [
  include.slots,
  include.guest(['id', 'fullName', 'phone', 'email']),
  include.homestay(['id', 'title', 'ownerId'], [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone'] }]),
];

// @route GET /api/admin/dashboard
// @access Private (admin)
const getAdminDashboard = asyncHandler(async (req, res) => {
  const today = todayIST();
  const live = ['confirmed', 'completed'];
  const [
    activeHomestays,
    inactiveHomestays,
    totalOwners,
    totalCustomers,
    totalBookings,
    todaysBookings,
    upcomingBookings,
    monthlyBookings,
    advanceCollected,
    pendingApplications,
    recentBookings,
    recentApplications,
  ] = await Promise.all([
    Homestay.count({ where: { status: 'active' } }),
    Homestay.count({ where: { status: 'inactive' } }),
    User.count({ where: { role: 'owner' } }),
    User.count({ where: { role: 'guest' } }),
    Booking.count({ where: { status: live } }),
    Booking.count({ where: { status: live, id: idsWithSlotDate('=', today) } }),
    Booking.count({ where: { status: 'confirmed', id: idsWithSlotDate('>=', today) } }),
    Booking.count({ where: { status: live, id: idsWithSlotBetween(startOfMonth(today), endOfMonth(today)) } }),
    Booking.sum('advanceAmount', { where: { source: 'online', paymentStatus: 'paid' } }),
    PartnerApplication.count({ where: { status: 'pending' } }),
    Booking.findAll({
      where: { status: live },
      include: bookingListIncludes(),
      order: [['confirmedAt', 'DESC'], ['id', 'DESC']],
      limit: 6,
    }),
    PartnerApplication.findAll({ order: [['createdAt', 'DESC']], limit: 6 }),
  ]);

  return success(res, 200, 'Admin dashboard fetched.', {
    // Kept for older dashboard widgets
    totalHomestays: activeHomestays + inactiveHomestays,
    confirmedBookings: upcomingBookings,
    totalUsers: totalOwners + totalCustomers,
    // Launch dashboard
    activeHomestays,
    inactiveHomestays,
    totalOwners,
    totalCustomers,
    totalBookings,
    todaysBookings,
    upcomingBookings,
    monthlyBookings,
    advanceCollected: Number(advanceCollected) || 0,
    pendingApplications,
    recentBookings,
    recentApplications,
  });
});

// ── Homestay Management ────────────────────────────────────────────────────

// @route GET /api/admin/homestays?q=&status=&limit=&offset=
// @access Private (admin)
// ?view=options is the light, complete list for the "choose a homestay"
// pickers (coupons, discounts, banners): name, prices and status only.
const listAllHomestays = asyncHandler(async (req, res) => {
  const where = {};
  const q = String(req.query.q || '').trim();
  if (['active', 'inactive'].includes(req.query.status)) where.status = req.query.status;
  if (q) where[Op.or] = [{ title: like(q) }, { address: like(q) }, { '$owner.full_name$': like(q) }];

  if (req.query.view === 'options') {
    const options = await Homestay.findAll({
      where: where.status ? { status: where.status } : {},
      attributes: ['id', 'title', 'dayPrice', 'nightPrice', 'kitchenCharge', 'stayTimes', 'status'],
      order: [['createdAt', 'DESC']],
    });
    return success(res, 200, 'Homestays fetched.', options);
  }

  const homestays = await Homestay.findAll({
    where,
    // The list shows the cover only; the homestay's own page loads the rest.
    attributes: { exclude: ['description', 'images'] },
    include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'email'] }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    ...pageOf(req.query, 200),
  });
  return success(res, 200, 'Homestays fetched.', homestays);
});

// @route GET /api/admin/homestays/:id
// @access Private (admin)
const getHomestayDetails = asyncHandler(async (req, res) => {
  const homestay = await Homestay.findByPk(req.params.id, {
    include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'email', 'plan', 'planEndsAt', 'isActive', 'isApprovedOwner'] }],
  });
  if (!homestay) return failure(res, 404, 'Homestay not found.');

  const [bookingCount, onlineCount, offlineCount] = await Promise.all([
    Booking.count({ where: { homestayId: homestay.id, status: ['confirmed', 'completed'] } }),
    Booking.count({ where: { homestayId: homestay.id, status: ['confirmed', 'completed'], source: 'online' } }),
    Booking.count({ where: { homestayId: homestay.id, status: ['confirmed', 'completed'], source: 'offline' } }),
  ]);
  return success(res, 200, 'Homestay fetched.', {
    ...homestay.toJSON(),
    // What applies when stayTimes is null.
    defaultStayTimes: await settingsService.get('stayTimes'),
    stats: { bookingCount, onlineCount, offlineCount },
  });
});

// @route PATCH /api/admin/homestays/:id/status
// body: { status: 'active' | 'inactive' }
// @access Private (admin)
const setHomestayStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['active', 'inactive'].includes(status)) {
    return failure(res, 400, 'status must be active or inactive.');
  }
  const homestay = await Homestay.findByPk(req.params.id);
  if (!homestay) return failure(res, 404, 'Homestay not found.');
  await homestay.update({ status });
  return success(res, 200, 'Homestay status updated.', homestay);
});

// ── Booking Management ─────────────────────────────────────────────────────

// Shared filters for booking lists (bookings + payments).
// q: booking ID, guest name, phone, homestay, owner. from/to: stay dates.
const bookingFilters = (query) => {
  const where = {};
  const q = String(query.q || '').trim();
  if (['pending_payment', 'confirmed', 'completed', 'cancelled', 'expired'].includes(query.status)) where.status = query.status;
  if (['online', 'offline'].includes(query.source)) where.source = query.source;
  if (isValidDate(query.from) || isValidDate(query.to)) {
    where.id = idsWithSlotBetween(isValidDate(query.from) ? query.from : null, isValidDate(query.to) ? query.to : null);
  }
  if (q) {
    where[Op.or] = [
      { bookingId: like(q) },
      { guestName: like(q) },
      { contactPhone: like(q.replace(/\s+/g, '')) },
      { '$homestay.title$': like(q) },
      { '$homestay.owner.full_name$': like(q) },
    ];
  }
  return where;
};

// @route GET /api/admin/bookings?status=&source=&q=&from=&to=
// @access Private (admin)
const listAllBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.findAll({
    where: bookingFilters(req.query),
    include: bookingListIncludes(),
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    ...pageOf(req.query, 200),
  });
  return success(res, 200, 'Bookings fetched.', bookings);
});

// Full booking JSON (+ amounts, stay summary, messages) for detail screens.
const bookingDetailsJson = async (where) => {
  const booking = await Booking.findOne({
    where,
    include: [
      include.slots,
      include.guest(['id', 'fullName', 'phone', 'email']),
      include.homestay(
        ['id', 'title', 'address', 'dayPrice', 'nightPrice', 'ownerId'],
        [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'email', 'plan', 'planEndsAt'] }]
      ),
    ],
  });
  if (!booking) return null;
  const json = booking.toJSON();
  return {
    ...json,
    ...summarizeStay(json.slots),
    amounts: computeBookingAmounts(json, json.homestay),
    messages: templates.messagesForBooking(json),
  };
};

// @route GET /api/admin/bookings/:bookingId   (bookingId = public id, e.g. the one in notifications)
// @access Private (admin)
const getBookingDetails = asyncHandler(async (req, res) => {
  const details = await bookingDetailsJson({ bookingId: req.params.bookingId });
  if (!details) return failure(res, 404, 'Booking not found.');
  return success(res, 200, 'Booking fetched.', details);
});

// ── Customer & Owner Management ────────────────────────────────────────────

const peopleWhere = (role, query) => {
  const where = { role };
  const q = String(query.q || '').trim();
  if (q) where[Op.or] = [{ fullName: like(q) }, { email: like(q) }, { phone: like(q.replace(/\s+/g, '')) }];
  if (query.status === 'active') where.isActive = true;
  if (query.status === 'inactive') where.isActive = false;
  return where;
};

// @route GET /api/admin/customers?q=&status=
// @access Private (admin) — registered customers with their booking counts
const listCustomers = asyncHandler(async (req, res) => {
  const customers = await User.findAll({
    where: peopleWhere('guest', req.query),
    attributes: {
      include: [
        [
          literal("(SELECT COUNT(*) FROM bookings b WHERE b.guest_id = `User`.`id` AND b.status IN ('confirmed','completed'))"),
          'bookingCount',
        ],
      ],
    },
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    ...pageOf(req.query, 200),
  });
  return success(
    res,
    200,
    'Customers fetched.',
    customers.map((c) => ({ ...c.toJSON(), bookingCount: Number(c.get('bookingCount')) || 0 }))
  );
});

// @route GET /api/admin/customers/:id
// @access Private (admin)
const getCustomer = asyncHandler(async (req, res) => {
  const customer = await User.findOne({ where: { id: req.params.id, role: 'guest' } });
  if (!customer) return failure(res, 404, 'Customer not found.');
  const bookings = await Booking.findAll({
    where: { guestId: customer.id },
    include: bookingListIncludes(),
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Customer fetched.', { ...customer.toJSON(), bookings });
});

// @route GET /api/admin/owners?q=&status=&plan=
// @access Private (admin)
const listOwners = asyncHandler(async (req, res) => {
  const where = peopleWhere('owner', req.query);
  if (['basic', 'pro'].includes(req.query.plan)) where.plan = req.query.plan;
  const owners = await User.findAll({
    where,
    include: [{ model: Homestay, as: 'homestays', attributes: ['id', 'ownerId', 'title', 'status'], separate: true }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    ...pageOf(req.query, 200),
  });
  return success(
    res,
    200,
    'Owners fetched.',
    owners.map((o) => ({ ...o.toJSON(), homestays: (o.homestays || []).map((h) => h.toJSON()) }))
  );
});

// @route GET /api/admin/owners/:id
// @access Private (admin) — profile, homestays, bookings (online + offline)
const getOwner = asyncHandler(async (req, res) => {
  const owner = await User.findOne({
    where: { id: req.params.id, role: 'owner' },
    include: [{ model: Homestay, as: 'homestays' }],
  });
  if (!owner) return failure(res, 404, 'Owner not found.');
  const homestayIds = owner.homestays.map((h) => h.id);
  const [bookings, application] = await Promise.all([
    Booking.findAll({
      where: { homestayId: homestayIds },
      include: bookingListIncludes(),
      order: [['createdAt', 'DESC']],
    }),
    PartnerApplication.findOne({ where: { ownerUserId: owner.id }, order: [['reviewedAt', 'DESC']] }),
  ]);
  return success(res, 200, 'Owner fetched.', {
    ...owner.toJSON(),
    homestays: owner.homestays.map((h) => h.toJSON()),
    bookings,
    application,
    welcomeMessage: { phone: owner.phone, text: templates.ownerWelcome(owner) },
  });
});

// @route POST /api/admin/owners/:id/manage-session
// @access Private (admin)
// Returns a one-time code that opens this owner's portal signed in as them,
// marked as run by this admin (see sessionHandoff and authController).
const createOwnerManageSession = asyncHandler(async (req, res) => {
  const owner = await User.findOne({ where: { id: req.params.id, role: 'owner' } });
  if (!owner) return failure(res, 404, 'Owner not found.');
  if (!owner.isActive) return failure(res, 409, 'This owner account is deactivated.');
  if (!owner.isApprovedOwner) return failure(res, 409, 'This owner is not approved yet.');
  return success(res, 201, 'Owner portal session created.', {
    code: createHandoffCode(owner.id, 'owner', req.user.id),
  });
});

// @route GET /api/admin/users?role=
// @access Private (admin)
const listUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const users = await User.findAll({
    where: ['guest', 'owner', 'admin'].includes(role) ? { role } : {},
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    ...pageOf(req.query, 200),
  });
  return success(res, 200, 'Users fetched.', users);
});

// @route PATCH /api/admin/users/:id/status
// body: { isActive: boolean }
// @access Private (admin) — customers and owners; admins can't be deactivated here
const setUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') return failure(res, 400, 'isActive must be a boolean.');
  const user = await User.findByPk(req.params.id);
  if (!user) return failure(res, 404, 'User not found.');
  if (user.role === 'admin') return failure(res, 403, 'Admin accounts cannot be deactivated here.');
  await user.update({ isActive });
  return success(res, 200, 'User status updated.', user);
});

module.exports = {
  getAdminDashboard,
  listAllHomestays,
  getHomestayDetails,
  setHomestayStatus,
  listAllBookings,
  getBookingDetails,
  bookingDetailsJson,
  bookingFilters,
  bookingListIncludes,
  listCustomers,
  getCustomer,
  listOwners,
  getOwner,
  createOwnerManageSession,
  listUsers,
  setUserStatus,
};
