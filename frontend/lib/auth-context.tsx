'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, apiFetch, setAccessToken } from './api';
import { User } from './types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  membershipFor: (communityId: string) => User['memberships'] extends (infer M)[] | undefined ? M | undefined : never;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    try {
      const me = await api.get<User>('/auth/me');
      setUser(me);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    // On a fresh page load there's no in-memory access token yet - attempt a
    // silent refresh using the httpOnly cookie, then fetch the profile.
    (async () => {
      try {
        const res = await apiFetch<{ accessToken: string }>('/auth/refresh', { method: 'POST', skipAuthRetry: true });
        setAccessToken(res.accessToken);
        await loadMe();
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [loadMe]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<{ accessToken: string }>('/auth/login', { email, password });
      setAccessToken(res.accessToken);
      await loadMe();
    },
    [loadMe],
  );

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      const res = await api.post<{ accessToken: string }>('/auth/register', { email, password, displayName });
      setAccessToken(res.accessToken);
      await loadMe();
    },
    [loadMe],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout');
    setAccessToken(null);
    setUser(null);
  }, []);

  const membershipFor = useCallback(
    (communityId: string) => user?.memberships?.find((m) => m.communityId === communityId) as any,
    [user],
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, membershipFor }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
