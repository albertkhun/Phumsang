import apiClient from './apiClient';

// payload: { fullName, email, phone, password, confirmPassword }
export const register = (payload) => apiClient.post('/auth/register', payload);

export const login = (email, password) => apiClient.post('/auth/login', { email, password });

// credential: the ID token returned by the "Sign in with Google" button
export const googleLogin = (credential) => apiClient.post('/auth/google', { credential });

export const getMe = () => apiClient.get('/auth/me');

// payload: { fullName?, phone? }
export const updateProfile = (payload) => apiClient.put('/auth/profile', payload);

// Owner/admin signing in on the guest site: trade the session for a one-time
// code their portal can redeem. The token is passed explicitly because the
// guest site never stores owner/admin sessions.
export const createHandoff = (token) =>
  apiClient.post('/auth/handoff', null, { headers: { Authorization: `Bearer ${token}` } });
