import apiClient from './apiClient';

// params: { search, minPrice, maxPrice, date, types, page, limit, sort }
// date (with types 'day', 'night' or 'day,night') keeps only homestays free then.
// sort: 'random' shuffles; otherwise Pro homestays come first.
export const listHomestays = (params = {}) => apiClient.get('/homestays', { params });

// Every active homestay with a map pin (Explore Map), not paginated.
export const listMapHomestays = () => apiClient.get('/homestays/map');

export const getHomestayById = (id) => apiClient.get(`/homestays/${id}`);

export const getAvailability = (id, from, to) =>
  apiClient.get(`/homestays/${id}/availability`, { params: { from, to } });

// Live homepage banners (active, in schedule), in display order.
export const listBanners = () => apiClient.get('/banners');
