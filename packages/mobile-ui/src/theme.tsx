import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { palette, type ColorScheme, type Colors } from '@uxr/shared/theme';

interface ThemeValue {
  c: Colors;
  scheme: ColorScheme;
}

const ThemeContext = createContext<ThemeValue>({ c: palette.light, scheme: 'light' });

export function ThemeProvider({ children, force }: { children: ReactNode; force?: ColorScheme }) {
  const system = useColorScheme();
  const scheme: ColorScheme = force ?? (system === 'dark' ? 'dark' : 'light');
  const value = useMemo(() => ({ c: palette[scheme], scheme }), [scheme]);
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
    shadowColor: '#111214',
    shadowOffset: { width: 0, height: e[0] },
    shadowRadius: e[1],
    shadowOpacity: e[2],
    elevation: e[3],
  };
}
