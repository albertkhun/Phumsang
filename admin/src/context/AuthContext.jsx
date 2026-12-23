import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { getMe } from '../api/authApi';
import { disablePush } from '../push/pushClient';
import { isTokenExpired, AUTH_EXPIRED_EVENT } from '../utils/token';

const AuthContext = createContext(null);

const TOKEN_KEY = 'stayloktak_admin_token';
const USER_KEY = 'stayloktak_admin_user';

const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

// The saved session, read once on start. An expired token is dropped here,
// so it goes straight to sign-in without a server round trip.
const savedSession = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token || isTokenExpired(token)) {
    clearSession();
    return { token: null, user: null };
  }
  try {
    return { token, user: JSON.parse(localStorage.getItem(USER_KEY) || 'null') };
  } catch {
    return { token, user: null };
  }
};

export function AuthProvider({ children }) {
  const [initial] = useState(savedSession);
  const [user, setUser] = useState(initial.user);
  // A signed-in admin with a saved account opens straight away; the account
  // is re-checked in the background. Only wait when there is nothing saved.
  const [loading, setLoading] = useState(!!initial.token && !initial.user);
  // Set when the account could not be checked (no connection) and there is
  // no saved copy to open with: ProtectedRoute offers a retry.
  const [authError, setAuthError] = useState('');

  const check = useCallback(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setUser(null);
      setLoading(false);
      return Promise.resolve();
    }
    setAuthError('');
    return getMe()
      .then((res) => {
        setUser(res.data);
        localStorage.setItem(USER_KEY, JSON.stringify(res.data));
      })
      .catch((err) => {
        // Sign out only when the session is rejected, never on a network blip.
        if (err?.statusCode === 401) {
          clearSession();
          setUser(null);
        } else if (!localStorage.getItem(USER_KEY)) {
          setAuthError(err?.message || "Can't reach Phumsang right now.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  // Any request rejected with 401 (see apiClient) signs out at once.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const retry = useCallback(() => {
    setLoading(true);
    return check();
  }, [check]);

  const login = useCallback((token, userData) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setAuthError('');
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    // Stop phone/laptop alerts for this device first (needs the token). Never
    // block logout on it: give up after a few seconds or on any error.
    await Promise.race([disablePush().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    clearSession();
    setUser(null);
  }, []);

  const isAdmin = !!user && user.role === 'admin';

  // Same object until something in it changes, so consumers don't re-render
  // every time the provider does.
  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, isAdmin, loading, authError, retry, login, logout }),
    [user, isAdmin, loading, authError, retry, login, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
