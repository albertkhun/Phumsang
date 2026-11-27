import { createHandoff } from '../api/authApi';

// Owner and admin portals are separate apps. Owners/admins who sign in on the
// guest site are sent straight to their own portal instead.
export const PORTAL_URLS = {
  owner: import.meta.env.VITE_OWNER_APP_URL || 'http://localhost:3000',
  admin: import.meta.env.VITE_ADMIN_APP_URL || 'http://localhost:8080',
};

export const portalForRole = (role) => (role === 'owner' || role === 'admin' ? role : null);

// Swaps the fresh session token for a one-time code and leaves for the portal.
// The code goes in the URL fragment so it never reaches server logs or referrers.
export async function redirectToPortal(token) {
  const res = await createHandoff(token);
  const { code, portal } = res.data;
  window.location.assign(`${PORTAL_URLS[portal]}/auth/handoff#code=${encodeURIComponent(code)}`);
}
