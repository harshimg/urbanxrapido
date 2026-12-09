import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { palette, type ColorScheme, type Colors } from '@uxr/shared/theme';
import { storage } from './client/storage';

/** What the user picked in Account → Appearance. 'system' follows the phone's setting. */
export type ThemePreference = 'light' | 'dark' | 'system';

const PREF_KEY = 'uxr.theme';
const isPref = (v: unknown): v is ThemePreference => v === 'light' || v === 'dark' || v === 'system';

interface ThemeValue {
  c: Colors;
  scheme: ColorScheme;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue>({ c: palette.light, scheme: 'light', preference: 'light', setPreference: () => {} });

/**
 * Light by default: the product look is a clean white marketplace (DESIGN.md §2).
 * Users can switch to dark (or follow the system) from Account; the choice is saved on the device.
 */
export function ThemeProvider({ children, force }: { children: ReactNode; force?: ColorScheme }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('light');

  useEffect(() => {
    let alive = true;
    storage.get(PREF_KEY).then((v) => {
      if (alive && isPref(v)) setPref(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    storage.set(PREF_KEY, p).catch(() => {});
  }, []);

  const scheme: ColorScheme = force ?? (preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference);
  const value = useMemo(() => ({ c: palette[scheme], scheme, preference, setPreference }), [scheme, preference, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/** Shadow style for an elevation level (no shadows in dark mode — surfaces carry depth there). */
export function shadow(level: 'e1' | 'e2' | 'e3', scheme: ColorScheme) {
  if (scheme === 'dark') return {};
  const e = { e1: [1, 3, 0.08, 1], e2: [4, 12, 0.12, 4], e3: [12, 32, 0.18, 12] }[level];
  return {
    shadowColor: '#0F0F10',
    shadowOffset: { width: 0, height: e[0] },
    shadowRadius: e[1],
    shadowOpacity: e[2],
    elevation: e[3],
  };
}
