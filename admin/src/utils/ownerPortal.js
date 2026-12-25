import { createOwnerManageSession } from '../api/adminApi';

export const OWNER_APP_URL = (import.meta.env.VITE_OWNER_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

// Opens the owner's portal in a new tab, signed in as that owner.
// The tab is opened before the request so popup blockers allow it; the
// one-time code goes in the URL fragment so it never reaches server logs.
export async function openOwnerPortal(ownerId) {
  const win = window.open('about:blank', '_blank');
  try {
    const res = await createOwnerManageSession(ownerId);
    const url = `${OWNER_APP_URL}/auth/handoff#code=${encodeURIComponent(res.data.code)}`;
    if (!win) {
      window.location.assign(url);
      return;
    }
    win.opener = null;
    win.location.href = url;
  } catch (err) {
    if (win) win.close();
    throw err;
  }
}
