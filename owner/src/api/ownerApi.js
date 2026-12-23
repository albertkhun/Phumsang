import apiClient from './apiClient';

export const getDashboard = () => apiClient.get('/owner/dashboard');

export const getMyHomestays = () => apiClient.get('/owner/homestays');

export const createHomestay = (formData) =>
  apiClient.post('/owner/homestays', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 5 * 60 * 1000, // up to 20 photos on a slow connection
  });

export const updateHomestay = (id, formData) =>
  apiClient.put(`/owner/homestays/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 5 * 60 * 1000, // up to 20 photos on a slow connection
  });

export const deleteHomestayImage = (id, publicId) =>
  apiClient.delete(`/owner/homestays/${id}/images/${encodeURIComponent(publicId)}`);

// Discounts: separate Day / Night prices on chosen dates, a range, weekdays or
// always. Managed per homestay; the normal prices stay unchanged.
// payload: { name?, dayPrice?, nightPrice?, scheduleType: 'dates'|'range'|'weekly'|'always',
//            dates?, startDate?, endDate?, weekdays? }
export const getHomestayDiscounts = (homestayId) => apiClient.get(`/owner/homestays/${homestayId}/discounts`);

export const createDiscount = (homestayId, payload) =>
  apiClient.post(`/owner/homestays/${homestayId}/discounts`, payload);

export const updateDiscount = (homestayId, discountId, payload) =>
  apiClient.put(`/owner/homestays/${homestayId}/discounts/${discountId}`, payload);

export const setDiscountActive = (homestayId, discountId, isActive) =>
  apiClient.patch(`/owner/homestays/${homestayId}/discounts/${discountId}/active`, { isActive });

export const deleteDiscount = (homestayId, discountId) =>
  apiClient.delete(`/owner/homestays/${homestayId}/discounts/${discountId}`);

// Phumsang offers (admin discounts) covering the homestay, read-only.
export const getPlatformDiscounts = (homestayId) => apiClient.get(`/owner/homestays/${homestayId}/platform-discounts`);

export const getOwnerCalendar = (homestayId, from, to) =>
  apiClient.get(`/owner/homestays/${homestayId}/calendar`, { params: { from, to } });

export const updateOwnerSlot = (homestayId, payload) =>
  apiClient.patch(`/owner/homestays/${homestayId}/calendar`, payload);

export const getOwnerBookings = () => apiClient.get('/owner/bookings');

export const getOwnerBookingHistory = () => apiClient.get('/owner/bookings/history');

// One booking (by _id or public booking ID) at one of the owner's homestays.
export const getOwnerBooking = (id) => apiClient.get(`/owner/bookings/${encodeURIComponent(id)}`);

// Guest arrival: completes the stay from its first date on.
// data: { result: 'checked_in' | 'already_completed' | 'too_early', opensOn?, booking }
export const checkInBooking = (id) => apiClient.post(`/owner/bookings/${encodeURIComponent(id)}/check-in`);

export const getOwnerCustomers = () => apiClient.get('/owner/customers');

// Booking taken outside Phumsang (phone / WhatsApp / walk-in).
// payload: { slots: [{date, period}], guestName, contactPhone, guestCount, totalAmount, advanceAmount }
// Returns: { booking, slots } (slots = updated calendar entries)
export const createOfflineBooking = (homestayId, payload) =>
  apiClient.post(`/owner/homestays/${homestayId}/offline-bookings`, payload);

// One customer's bookings. key = account id, or "phone:+91…" for guests without an account.
export const getCustomerBookings = (key) => apiClient.get(`/owner/customers/${encodeURIComponent(key)}/bookings`);

// Reports (JSON). Exports use utils/download with ?format=xlsx|pdf.
export const getReport = (params) => apiClient.get('/owner/reports', { params });

// The approved partner application (prefills "Add homestay").
export const getApprovedApplication = () => apiClient.get('/owner/application');

// Plan & billing (Pro subscription)
// Returns { plan, isPro, endsAt, graceEndsAt, inGrace, daysLeft, hadPro, quotes, history, homestays }
export const getSubscription = () => apiClient.get('/owner/subscription');

// Returns { subscription, payuParams, payuEndpoint } to POST to PayU.
export const startSubscriptionCheckout = (months) => apiClient.post('/owner/subscription/checkout', { months });

// Basic plan: choose which homestay is listed on phumsang.in.
export const setListedHomestay = (homestayId) => apiClient.patch(`/owner/homestays/${homestayId}/listed`);