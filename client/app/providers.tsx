'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User, LoginResponse } from '@/lib/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost/api';
const TOKEN_KEY = 'auth_token';

export class UnauthorizedError extends Error {
  constructor() {
    super('Unauthorized');
    this.name = 'UnauthorizedError';
  }
}

interface AuthCtx {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
  fetchAuthed: (input: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Hydrate from localStorage AFTER mount (avoids SSR mismatch — Pitfall A5/C1).
  // NEVER read localStorage during render.
  useEffect(() => {
    const saved = localStorage.getItem(TOKEN_KEY);
    if (!saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- bootstrap path: flips loading off once when no token is found
      setLoading(false);
      return;
    }
    fetch(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${saved}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error('token invalid');
        return r.json() as Promise<User>;
      })
      .then((u) => {
        setToken(saved);
        setUser(u);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => setLoading(false));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    // Hard redirect — security boundary, not UX. D-37.
    window.location.href = '/login';
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<User> => {
    // FastAPI OAuth2PasswordRequestForm requires form-encoding (R-3.4).
    const body = new URLSearchParams({ username, password });
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) throw new Error('Invalid credentials');
    const { access_token } = (await res.json()) as LoginResponse;

    // Token schema has only {access_token, token_type} — no embedded user.
    // Follow up with /users/me to populate the user object.
    const meRes = await fetch(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!meRes.ok) throw new Error('Login succeeded but /users/me failed');
    const me = (await meRes.json()) as User;

    localStorage.setItem(TOKEN_KEY, access_token);
    setToken(access_token);
    setUser(me);
    return me;
  }, []);

  const fetchAuthed = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const url = input.startsWith('http') ? input : `${API_URL}${input}`;
      const res = await fetch(url, {
        ...init,
        headers: {
          ...(init.headers ?? {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.status === 401) {
        // Clear storage + hard redirect (D-40). Throw so callers short-circuit.
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
        window.location.href = '/login';
        throw new UnauthorizedError();
      }
      return res; // raw Response; callers parse JSON / handle non-OK
    },
    [token]
  );

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, fetchAuthed }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
