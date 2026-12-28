import apiClient from './apiClient';

export const login = (email, password) => apiClient.post('/auth/login', { email, password });

// credential: the ID token returned by the "Sign in with Google" button
export const googleLogin = (credential) => apiClient.post('/auth/google', { credential });

export const getMe = () => apiClient.get('/auth/me');

// Owner account creation from the link emailed after partner approval.
export const getInvite = (token) => apiClient.get(`/auth/invite/${encodeURIComponent(token)}`);

// body: { token } + ({ credential } | { fullName, phone, password, confirmPassword }),
// or just { token } with the authToken of the existing account to link.
// Never sends this browser's saved session: it may be a different owner's.
export const acceptInvite = (body, authToken) =>
  apiClient.post('/auth/accept-invite', body, authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : { skipAuth: true });

// Redeems the one-time code the guest website hands over after an
// owner/admin signs in there.
export const exchangeHandoff = (code) => apiClient.post('/auth/handoff/exchange', { code, portal: 'owner' });
