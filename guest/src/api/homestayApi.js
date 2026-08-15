import apiClient from './apiClient';

// params: { search, minPrice, maxPrice, page, limit }
export const listHomestays = (params = {}) => apiClient.get('/homestays', { params });

export const getHomestayById = (id) => apiClient.get(`/homestays/${id}`);

export const getAvailability = (id, from, to) =>
  apiClient.get(`/homestays/${id}/availability`, { params: { from, to } });
