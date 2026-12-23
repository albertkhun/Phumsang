// True when a JWT's own expiry ("exp") has passed. Reads the payload only, so
// an expired session goes straight to sign-in without asking the server.
// Anything unreadable counts as not expired: the server decides then.
export function isTokenExpired(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return typeof exp === 'number' && exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

// Fired by apiClient when the server rejects the current session (401), so
// AuthContext signs out at once instead of leaving a half-signed-in screen.
export const AUTH_EXPIRED_EVENT = 'phumsang:auth-expired';
