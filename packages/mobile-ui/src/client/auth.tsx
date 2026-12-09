import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Role } from '@uxr/shared/types';
import { api, configureApi } from './api';
import { storage } from './storage';

export interface AuthUser {
  id: string;
  phone: string;
  role: Role;
  name: string | null;
}

interface AuthValue {
  ready: boolean;
  token: string | null;
  user: AuthUser | null;
  role: Role;
  signIn: (token: string, user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: AuthUser) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Restores the saved session on start, wires the token into api(), and signs out on any 401. */
export function AuthProvider({ role, children }: { role: Role; children: ReactNode }) {
  const tokenKey = `uxr.${role}.token`;
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const tokenRef = useRef<string | null>(null);

  const signOut = useCallback(async () => {
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    await storage.remove(tokenKey);
  }, [tokenKey]);

  useEffect(() => {
    configureApi({ getToken: () => tokenRef.current, onUnauthorized: () => void signOut() });
    (async () => {
      const saved = await storage.get(tokenKey);
      if (saved) {
        tokenRef.current = saved;
        try {
          setUser(await api<AuthUser>('/auth/me'));
          setToken(saved);
        } catch {
          tokenRef.current = null;
        }
      }
      setReady(true);
    })();
  }, [signOut, tokenKey]);

  const signIn = useCallback(
    async (t: string, u: AuthUser) => {
      tokenRef.current = t;
      await storage.set(tokenKey, t);
      setToken(t);
      setUser(u);
    },
    [tokenKey],
  );

  const value = useMemo(
    () => ({ ready, token, user, role, signIn, signOut, setUser }),
    [ready, token, user, role, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
