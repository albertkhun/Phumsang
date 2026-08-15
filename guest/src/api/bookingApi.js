import apiClient from './apiClient';

// payload: { homestayId, slots: [{date, period}], guestCount, contactPhone }
export const initiateBooking = (payload) => apiClient.post('/bookings/initiate', payload);

// payload: { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
export const verifyPayment = (payload) => apiClient.post('/bookings/verify-payment', payload);

export const getMyUpcomingBookings = () => apiClient.get('/bookings/my/upcoming');

export const getMyBookingHistory = () => apiClient.get('/bookings/my/history');

export const getBookingById = (bookingId) => apiClient.get(`/bookings/${bookingId}`);

export const cancelBooking = (bookingId) => apiClient.patch(`/bookings/${bookingId}/cancel`);
