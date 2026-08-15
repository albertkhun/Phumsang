import apiClient from './apiClient';

export const getDashboard = () => apiClient.get('/owner/dashboard');

export const getMyHomestays = () => apiClient.get('/owner/homestays');

export const createHomestay = (formData) =>
  apiClient.post('/owner/homestays', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const updateHomestay = (id, formData) =>
  apiClient.put(`/owner/homestays/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const deleteHomestayImage = (id, publicId) =>
  apiClient.delete(`/owner/homestays/${id}/images/${encodeURIComponent(publicId)}`);

export const getOwnerCalendar = (homestayId, from, to) =>
  apiClient.get(`/owner/homestays/${homestayId}/calendar`, { params: { from, to } });

export const updateOwnerSlot = (homestayId, payload) =>
  apiClient.patch(`/owner/homestays/${homestayId}/calendar`, payload);

export const getOwnerBookings = () => apiClient.get('/owner/bookings');

export const getOwnerBookingHistory = () => apiClient.get('/owner/bookings/history');

export const getOwnerCustomers = () => apiClient.get('/owner/customers');
