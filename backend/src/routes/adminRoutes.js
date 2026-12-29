const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, authorize } = require('../middleware/authMiddleware');
const { makeUploader } = require('../config/cloudinary');
const admin = require('../controllers/adminController');
const applications = require('../controllers/partnerApplicationController');
const { adminUpdateHomestay, setHomestayStayTimes } = require('../controllers/homestayController');
const payments = require('../controllers/paymentController');
const coupons = require('../controllers/couponController');
const discounts = require('../controllers/platformDiscountController');
const banners = require('../controllers/bannerController');
const settings = require('../controllers/settingsController');
const { getAdminReport } = require('../controllers/reportController');

const subs = require('../controllers/subscriptionController');

const router = express.Router();

const uploadHomestayImages = makeUploader('homestays').fields([
  { name: 'coverImage', maxCount: 1 },
  { name: 'galleryImages', maxCount: 20 },
]);
const uploadBannerImages = makeUploader('banners').fields([
  { name: 'image', maxCount: 1 },
  { name: 'mobileImage', maxCount: 1 },
]);

// Every route below requires a logged-in admin.
router.use(protect, authorize('admin'));

// 1. Dashboard
router.get('/dashboard', admin.getAdminDashboard);

// 2. Partner Applications
router.get('/partner-applications', applications.listApplications);
router.post('/partner-applications', applications.createOwnerInvite);
router.get('/partner-applications/:id', applications.getApplication);
router.patch('/partner-applications/:id/approve', [body('reviewNote').optional().isString()], validate, applications.approveApplication);
router.patch('/partner-applications/:id/reject', [body('reviewNote').optional().isString()], validate, applications.rejectApplication);
router.post('/partner-applications/:id/invite', applications.regenerateInvite);
router.delete('/partner-applications/:id', applications.deleteApplication);

// 3. Homestay Management
router.get('/homestays', admin.listAllHomestays);
router.get('/homestays/:id', admin.getHomestayDetails);
router.put('/homestays/:id', uploadHomestayImages, adminUpdateHomestay);
router.patch('/homestays/:id/status', [body('status').isIn(['active', 'inactive'])], validate, admin.setHomestayStatus);
router.patch('/homestays/:id/stay-times', setHomestayStayTimes);

// 4. Booking Management
router.get('/bookings', admin.listAllBookings);
router.get('/bookings/:bookingId', admin.getBookingDetails);

// 5. Payment Management
router.get('/payments', payments.listPayments);
router.patch('/payments/:bookingId/payout', payments.updatePayout);
router.patch('/payments/:bookingId/refund', payments.markRefunded);

// 6. Discount Coupons
router.get('/coupons', coupons.listCoupons);
router.post('/coupons', coupons.createCoupon);
router.get('/coupons/:id', coupons.getCoupon);
router.put('/coupons/:id', coupons.updateCoupon);
router.patch('/coupons/:id/status', coupons.setCouponStatus);

// 6b. Discounts (Phumsang offers): Day / Night / kitchen prices for one,
// several or all homestays on a schedule, optionally first N bookings each.
router.get('/discounts', discounts.listPlatformDiscounts);
router.post('/discounts', discounts.createPlatformDiscount);
router.put('/discounts/:id', discounts.updatePlatformDiscount);
router.patch('/discounts/:id/active', discounts.setPlatformDiscountActive);
router.delete('/discounts/:id', discounts.deletePlatformDiscount);

// 7. Banner Management
router.get('/banners', banners.listBanners);
router.post('/banners', uploadBannerImages, banners.createBanner);
router.patch('/banners/reorder', banners.reorderBanners);
router.put('/banners/:id', uploadBannerImages, banners.updateBanner);
router.patch('/banners/:id/status', banners.setBannerStatus);
router.delete('/banners/:id', banners.deleteBanner);

// 8. Customer Management & 9. Owner Management
router.get('/customers', admin.listCustomers);
router.get('/customers/:id', admin.getCustomer);
router.get('/owners', admin.listOwners);
router.get('/owners/:id', admin.getOwner);
router.post('/owners/:id/manage-session', admin.createOwnerManageSession);
// Owner Pro plan: list, grant (offline payment or free) and cancel.
router.get('/subscriptions', subs.listSubscriptions);
router.get('/subscriptions/quote', subs.adminQuotes);
router.post(
  '/subscriptions',
  [body('ownerId').isString().notEmpty(), body('months').isIn([1, 3, 6, 12, '1', '3', '6', '12'])],
  validate,
  subs.grantSubscription
);
router.patch('/subscriptions/:id/cancel', subs.cancelSubscription);
router.get('/users', admin.listUsers);
router.patch('/users/:id/status', [body('isActive').isBoolean()], validate, admin.setUserStatus);

// 11. Reports & Analytics (JSON, or ?format=xlsx|pdf)
router.get('/reports', getAdminReport);

// 12. Platform Settings
router.get('/settings', settings.getSettings);
router.put('/settings', settings.updateSettings);
router.put('/profile', settings.updateAdminProfile);
router.put('/password', settings.changeAdminPassword);

// (10. Notifications live under /api/notifications)

module.exports = router;
