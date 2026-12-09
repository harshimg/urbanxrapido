import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage, useAuth } from '@uxr/mobile-ui';
import type { ProviderMe } from './types';

type ProfileState = 'loading' | 'missing' | 'ready' | 'error';

interface ProfileValue {
  me: ProviderMe | null;
  state: ProfileState;
  error: string | null;
  reload: () => Promise<void>;
}

const Ctx = createContext<ProfileValue | null>(null);

/** Loads /provider/me. 'missing' = signed in but never completed onboarding. */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [me, setMe] = useState<ProviderMe | null>(null);
  const [state, setState] = useState<ProfileState>('loading');
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setMe(await api<ProviderMe>('/provider/me'));
      setState('ready');
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'profile_missing') {
        setMe(null);
        setState('missing');
      } else {
        setError(errorMessage(e));
        setState((s) => (s === 'loading' ? 'error' : s));
      }
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setMe(null);
      setState('loading');
      return;
    }
    void reload();
  }, [token, reload]);

  const value = useMemo(() => ({ me, state, error, reload }), [me, state, error, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProfile() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useProfile outside ProfileProvider');
  return ctx;
}
