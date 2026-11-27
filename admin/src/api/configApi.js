import apiClient from './apiClient';

// Public settings from the backend (e.g. the Google Sign-In client ID).
export const getPublicConfig = () => apiClient.get('/config');
