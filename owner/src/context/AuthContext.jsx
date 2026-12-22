import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { getMe } from '../api/authApi';

const AuthContext = createContext(null);

const TOKEN_KEY = 'stayloktak_owner_token';
const USER_KEY = 'stayloktak_owner_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    getMe()
      .then((res) => {
        setUser(res.data);
        localStorage.setItem(USER_KEY, JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback((token, userData) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setUser(userData);
  }, []);

  // Re-reads the account (e.g. the plan after a payment or admin grant).
  const refreshUser = useCallback(async () => {
    const res = await getMe();
    setUser(res.data);
    localStorage.setItem(USER_KEY, JSON.stringify(res.data));
    return res.data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  // Only phone-verified users who are BOTH role='owner' AND isApprovedOwner
  // get through - a guest who logs in here (even correctly) is not an owner.
  const isApprovedOwner = !!user && user.role === 'owner' && user.isApprovedOwner;

  // Same object until something in it changes, so consumers don't re-render
  // every time the provider does.
  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, isApprovedOwner, loading, login, logout, refreshUser }),
    [user, isApprovedOwner, loading, login, logout, refreshUser]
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
