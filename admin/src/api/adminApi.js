import apiClient from './apiClient';

// Strip empty filters so URLs stay clean.
const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'));

// 1. Dashboard
export const getAdminDashboard = () => apiClient.get('/admin/dashboard');

// 2. Partner Applications
export const listApplications = (params) => apiClient.get('/admin/partner-applications', { params: clean(params) });
export const getApplication = (id) => apiClient.get(`/admin/partner-applications/${id}`);
export const approveApplication = (id, reviewNote) =>
  apiClient.patch(`/admin/partner-applications/${id}/approve`, { reviewNote });
export const rejectApplication = (id, reviewNote) =>
  apiClient.patch(`/admin/partner-applications/${id}/reject`, { reviewNote });
export const regenerateInvite = (id) => apiClient.post(`/admin/partner-applications/${id}/invite`);
// Reviewed applications only; the owner's account is kept.
export const deleteApplication = (id) => apiClient.delete(`/admin/partner-applications/${id}`);
// Admin-created owner account link (no application needed).
export const createOwnerInvite = (body) => apiClient.post('/admin/partner-applications', body);

// 3. Homestay Management
export const listAllHomestays = (params) => apiClient.get('/admin/homestays', { params: clean(params) });
// Every homestay, with only what a picker needs (title, prices, status).
export const listHomestayOptions = () => apiClient.get('/admin/homestays', { params: { view: 'options' } });
export const getHomestay = (id) => apiClient.get(`/admin/homestays/${id}`);
export const updateHomestay = (id, data) => apiClient.put(`/admin/homestays/${id}`, data);
// One homestay's own check-in / check-out times; null = back to the common ones.
export const setHomestayStayTimes = (id, stayTimes) => apiClient.patch(`/admin/homestays/${id}/stay-times`, { stayTimes });
export const setHomestayStatus = (id, status) => apiClient.patch(`/admin/homestays/${id}/status`, { status });

// 4. Booking Management
export const listAllBookings = (params) =>
  apiClient.get('/admin/bookings', { params: clean(typeof params === 'string' ? { status: params } : params) });
export const getBookingDetails = (bookingId) => apiClient.get(`/admin/bookings/${encodeURIComponent(bookingId)}`);

// 5. Payment Management
export const listPayments = (params) => apiClient.get('/admin/payments', { params: clean(params) });
export const updatePayout = (bookingId, data) =>
  apiClient.patch(`/admin/payments/${encodeURIComponent(bookingId)}/payout`, data);
// Record a refund made in the PayU dashboard. data: { reference, refundedAt }
export const markRefunded = (bookingId, data) =>
  apiClient.patch(`/admin/payments/${encodeURIComponent(bookingId)}/refund`, data);

// 6. Discount Coupons
export const listCoupons = () => apiClient.get('/admin/coupons');
export const getCoupon = (id) => apiClient.get(`/admin/coupons/${id}`);
export const createCoupon = (data) => apiClient.post('/admin/coupons', data);
export const updateCoupon = (id, data) => apiClient.put(`/admin/coupons/${id}`, data);
export const setCouponStatus = (id, isActive) => apiClient.patch(`/admin/coupons/${id}/status`, { isActive });

// 6b. Discounts (Phumsang offers): Day / Night / kitchen prices for one,
// several or all homestays on a schedule.
export const listDiscounts = () => apiClient.get('/admin/discounts');
export const createDiscount = (data) => apiClient.post('/admin/discounts', data);
export const updateDiscount = (id, data) => apiClient.put(`/admin/discounts/${id}`, data);
export const setDiscountActive = (id, isActive) => apiClient.patch(`/admin/discounts/${id}/active`, { isActive });
export const deleteDiscount = (id) => apiClient.delete(`/admin/discounts/${id}`);

// 7. Banner Management (multipart for images)
export const listBanners = () => apiClient.get('/admin/banners');
export const createBanner = (formData) =>
  apiClient.post('/admin/banners', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 2 * 60 * 1000 });
export const updateBanner = (id, formData) =>
  apiClient.put(`/admin/banners/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 2 * 60 * 1000 });
export const setBannerStatus = (id, status) => apiClient.patch(`/admin/banners/${id}/status`, { status });
export const reorderBanners = (ids) => apiClient.patch('/admin/banners/reorder', { ids });
export const deleteBanner = (id) => apiClient.delete(`/admin/banners/${id}`);

// 8. Customers & 9. Owners
export const listCustomers = (params) => apiClient.get('/admin/customers', { params: clean(params) });
export const getCustomer = (id) => apiClient.get(`/admin/customers/${id}`);
export const listOwners = (params) => apiClient.get('/admin/owners', { params: clean(params) });
export const getOwner = (id) => apiClient.get(`/admin/owners/${id}`);
// One-time code that opens this owner's portal signed in as them ("Manage portal").
export const createOwnerManageSession = (id) => apiClient.post(`/admin/owners/${id}/manage-session`);
// Owner Pro plan (subscriptions): list, prices, grant (offline payment or free), cancel.
export const listSubscriptions = (params) => apiClient.get('/admin/subscriptions', { params: clean(params) });
export const getPlanQuotes = () => apiClient.get('/admin/subscriptions/quote');
export const grantSubscription = (data) => apiClient.post('/admin/subscriptions', data);
export const cancelSubscription = (id) => apiClient.patch(`/admin/subscriptions/${id}/cancel`);
export const listUsers = (role) => apiClient.get('/admin/users', { params: role ? { role } : {} });
export const setUserStatus = (id, isActive) => apiClient.patch(`/admin/users/${id}/status`, { isActive });

// 11. Reports
export const getReport = (params) => apiClient.get('/admin/reports', { params: clean(params) });

// 12. Platform Settings
export const getSettings = () => apiClient.get('/admin/settings');
export const updateSettings = (data) => apiClient.put('/admin/settings', data);
export const updateAdminProfile = (data) => apiClient.put('/admin/profile', data);
export const changeAdminPassword = (data) => apiClient.put('/admin/password', data);
