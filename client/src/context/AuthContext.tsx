import type { Auth, User } from '../types';

import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const clear = () => setUser(null);
    window.addEventListener('session-ended', clear);
    api.get<{ user: User }>('/auth/me')
      .then(response => { if (active) setUser(response.data.user); })
      .catch(() => { if (active) clear(); })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      window.removeEventListener('session-ended', clear);
    };
  }, []);

  const login: Auth["login"] = async (email, password) => {
    const response = await api.post<{ user: User }>('/auth/login', { email, password });

    setUser(response.data.user);

    return response.data.user;
  };

  const register: Auth["register"] = async (name, email, password) => {
    const response = await api.post<{ user: User }>('/auth/register', {
      name,
      email,
      password,
    });

    setUser(response.data.user);

    return response.data.user;
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('Missing AuthProvider');
  return auth;
}
