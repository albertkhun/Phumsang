const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAdminDashboard,
  listAllHomestays,
  setHomestayStatus,
  listAllBookings,
  getBookingDetails,
  listUsers,
  setUserStatus,
} = require('../controllers/adminController');
const {
  listApplications,
  approveApplication,
  rejectApplication,
} = require('../controllers/partnerApplicationController');

const router = express.Router();

// Every route below requires a logged-in admin.
router.use(protect, authorize('admin'));

router.get('/dashboard', getAdminDashboard);

router.get('/partner-applications', listApplications);
router.patch(
  '/partner-applications/:id/approve',
  [body('reviewNote').optional().isString()],
  validate,
  approveApplication
);
router.patch(
  '/partner-applications/:id/reject',
  [body('reviewNote').optional().isString()],
  validate,
  rejectApplication
);

router.get('/homestays', listAllHomestays);
router.patch(
  '/homestays/:id/status',
  [body('status').isIn(['active', 'inactive'])],
  validate,
  setHomestayStatus
);

router.get('/bookings', listAllBookings);
router.get('/bookings/:bookingId', getBookingDetails);

router.get('/users', listUsers);
router.patch(
  '/users/:id/status',
  [body('isActive').isBoolean()],
  validate,
  setUserStatus
);

module.exports = router;