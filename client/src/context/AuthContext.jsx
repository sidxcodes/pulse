import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(getToken());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!token) {
      setReady(true);
      return undefined;
    }
    api('/auth/me')
      .then((d) => alive && setUser(d.user))
      .catch((e) => {
        if (alive && e.status === 401) {
          setToken(null);
          setTokenState(null);
        }
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [token]);

  const finish = useCallback((d) => {
    setToken(d.token);
    setUser(d.user);
    setTokenState(d.token);
    return d.user;
  }, []);

  const login = useCallback((email, password) => api('/auth/login', { method: 'POST', body: { email, password } }).then(finish), [finish]);
  const register = useCallback(
    (name, email, password) => api('/auth/register', { method: 'POST', body: { name, email, password } }).then(finish),
    [finish]
  );
  const logout = useCallback(() => {
    setToken(null);
    setTokenState(null);
    setUser(null);
  }, []);
  const saveProfile = useCallback(async (patch) => {
    const d = await api('/users/me', { method: 'PATCH', body: patch });
    setUser(d.user);
    return d.user;
  }, []);

  const value = useMemo(
    () => ({ user, token, ready, login, register, logout, saveProfile, setUser }),
    [user, token, ready, login, register, logout, saveProfile]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
