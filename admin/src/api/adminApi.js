import apiClient from './apiClient';

export const getAdminDashboard = () => apiClient.get('/admin/dashboard');

export const listApplications = (status) =>
  apiClient.get('/admin/partner-applications', { params: status ? { status } : {} });

export const approveApplication = (id, reviewNote) =>
  apiClient.patch(`/admin/partner-applications/${id}/approve`, { reviewNote });

export const rejectApplication = (id, reviewNote) =>
  apiClient.patch(`/admin/partner-applications/${id}/reject`, { reviewNote });

export const listAllHomestays = () => apiClient.get('/admin/homestays');

export const setHomestayStatus = (id, status) =>
  apiClient.patch(`/admin/homestays/${id}/status`, { status });

export const listAllBookings = (status) =>
  apiClient.get('/admin/bookings', { params: status ? { status } : {} });

export const listUsers = (role) => apiClient.get('/admin/users', { params: role ? { role } : {} });

export const setUserStatus = (id, isActive) =>
  apiClient.patch(`/admin/users/${id}/status`, { isActive });

export const getBookingDetails = (bookingId) =>
  apiClient.get(`/admin/bookings/${encodeURIComponent(bookingId)}`);