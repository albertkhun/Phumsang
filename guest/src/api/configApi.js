import apiClient from './apiClient';

export const getPublicConfig = () => apiClient.get('/config');
