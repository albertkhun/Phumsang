import apiClient from './apiClient';

export const listFavorites = () => apiClient.get('/favorites');

export const listFavoriteIds = () => apiClient.get('/favorites/ids');

export const addFavorite = (homestayId) => apiClient.post(`/favorites/${homestayId}`);

export const removeFavorite = (homestayId) => apiClient.delete(`/favorites/${homestayId}`);
