import apiClient from './apiClient';

// payload: { homestayId, slots: [{date, period}], guestCount, contactPhone }
// Returns: { booking, payuParams, payuEndpoint }
export const initiateBooking = (payload) => apiClient.post('/bookings/initiate', payload);

export const getMyUpcomingBookings = () => apiClient.get('/bookings/my/upcoming');

export const getMyBookingHistory = () => apiClient.get('/bookings/my/history');

// Fetch a single booking by bookingId — used by BookingSuccess and BookingDetails pages.
export const getBookingById = (bookingId) => apiClient.get(`/bookings/${bookingId}`);

export const cancelBooking = (bookingId) => apiClient.patch(`/bookings/${bookingId}/cancel`);
