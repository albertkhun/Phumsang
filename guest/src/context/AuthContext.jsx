import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { getMe } from '../api/authApi';
import { isTokenExpired, AUTH_EXPIRED_EVENT } from '../utils/token';

const AuthContext = createContext(null);

const TOKEN_KEY = 'stayloktak_guest_token';
const USER_KEY = 'stayloktak_guest_user';

const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

// The saved session, read once on start. An expired token is dropped here.
const savedSession = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token || isTokenExpired(token)) {
    clearSession();
    return { token: null, user: null };
  }
  try {
    return { token, user: JSON.parse(localStorage.getItem(USER_KEY) || 'null') };
  } catch {
    localStorage.removeItem(USER_KEY);
    return { token, user: null };
  }
};

export function AuthProvider({ children }) {
  const [initial] = useState(savedSession);
  const [user, setUser] = useState(initial.user);
  // A saved account opens straight away and is re-checked in the background.
  // Only wait when there is a session but nothing saved to show.
  const [loading, setLoading] = useState(!!initial.token && !initial.user);

  const check = useCallback(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    const isCurrent = () => localStorage.getItem(TOKEN_KEY) === token;
    getMe()
      .then((res) => {
        if (!isCurrent()) return;
        setUser(res.data);
        localStorage.setItem(USER_KEY, JSON.stringify(res.data));
      })
      .catch((err) => {
        if (!isCurrent()) return;
        // Sign out only when the session is rejected, never on a network
        // blip (unless there is no saved account to carry on with).
        if (err?.statusCode === 401 || !localStorage.getItem(USER_KEY)) {
          clearSession();
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  useEffect(() => {
    // Any request rejected with 401 (see apiClient) signs out at once.
    const onExpired = () => setUser(null);
    // Signed in or out in another tab: follow it, so this tab never shows one
    // account while sending requests as another.
    const onStorage = (e) => {
      if (e.key === TOKEN_KEY && e.oldValue !== e.newValue) check();
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, [check]);

  const login = useCallback((token, userData) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setUser(userData);
  }, []);

  const updateUser = useCallback((userData) => {
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  // Google sign-ups must add a phone number before using the app.
  const needsPhone = !!user && !user.phone;

  // Same object until something in it changes, so consumers don't re-render
  // every time the provider does.
  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, needsPhone, loading, login, logout, updateUser }),
    [user, needsPhone, loading, login, logout, updateUser]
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
