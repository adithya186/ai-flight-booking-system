import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  fetchMeRequest,
  loginRequest,
  registerRequest,
  updatePreferencesRequest,
} from '../api/authApi';
import { getStoredToken, setStoredToken } from '../api/http';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const loadUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await fetchMeRequest();
      setUser(me);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const { user: loggedUser, token } = await loginRequest(credentials);
    setStoredToken(token);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (payload) => {
    const { user: newUser, token } = await registerRequest(payload);
    setStoredToken(token);
    setUser(newUser);
    return newUser;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  const updatePreferences = async (prefs) => {
    const updated = await updatePreferencesRequest(prefs);
    setUser(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
