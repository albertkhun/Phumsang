import apiClient from './apiClient';

// Logged in: { homestayId, slots: [{date, period}], guestCount }
//   (name and phone come from the user's profile)
// Guest:     { homestayId, slots, guestCount, guestName, contactPhone }
// Returns: { booking, payuParams, payuEndpoint }
export const initiateBooking = (payload) => apiClient.post('/bookings/initiate', payload);

export const getMyUpcomingBookings = () => apiClient.get('/bookings/my/upcoming');

export const getMyBookingHistory = () => apiClient.get('/bookings/my/history');

// Fetch a single booking by bookingId — used by BookingSuccess and BookingDetails pages.
// `access` is the token from the post-payment redirect; it lets guests who
// booked without an account open their confirmation.
export const getBookingById = (bookingId, access) =>
  apiClient.get(`/bookings/${bookingId}`, { params: access ? { access } : undefined });

export const cancelBooking = (bookingId) => apiClient.patch(`/bookings/${bookingId}/cancel`);

// Preview a coupon before paying. body: { couponCode, homestayId, slots, guestCount, contactPhone? }
// Returns { couponCode, description, totalAmount, discountAmount, advanceAmount, remainingAmount }.
export const validateCoupon = (body) => apiClient.post('/coupons/validate', body);
