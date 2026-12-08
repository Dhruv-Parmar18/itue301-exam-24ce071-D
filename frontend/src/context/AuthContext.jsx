import { createContext, useContext, useState } from 'react';
import { isTokenExpired } from '../utils/format';

const AuthContext = createContext(null);
const KEY = 'medislot-auth';

// Restore the session after a refresh, unless the token has expired
function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.token && !isTokenExpired(saved.token)) return saved;
  } catch { /* ignore corrupt storage */ }
  localStorage.removeItem(KEY);
  return { user: null, token: null };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);

  const login = (user, token) => {
    const next = { user, token };
    localStorage.setItem(KEY, JSON.stringify(next));
    setSession(next);
  };

  const logout = () => {
    localStorage.removeItem(KEY);
    setSession({ user: null, token: null });
  };

  const value = { user: session.user, token: session.token, role: session.user?.role ?? null, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
