import apiClient from './apiClient';

export const login = (email, password) => apiClient.post('/auth/login', { email, password });

// credential: the ID token returned by the "Sign in with Google" button
export const googleLogin = (credential) => apiClient.post('/auth/google', { credential });

export const getMe = () => apiClient.get('/auth/me');

// Redeems the one-time code the guest website hands over after an
// owner/admin signs in there.
export const exchangeHandoff = (code) => apiClient.post('/auth/handoff/exchange', { code, portal: 'admin' });
