// Design tokens — see DESIGN.md. All apps import from here; never hard-code values.

export const palette = {
  light: {
    ink: '#111214',
    inkMuted: '#5B5E66',
    inkFaint: '#9A9DA4',
    paper: '#FFFFFF',
    surface: '#F5F5F2',
    surfaceRaised: '#FFFFFF',
    line: '#E6E6E1',
    spark: '#FF5A1F',
    sparkSoft: '#FFEDE5',
    onSpark: '#FFFFFF',
    onInk: '#FFFFFF',
    success: '#12A150',
    warning: '#D97706',
    danger: '#DC3545',
    info: '#2563EB',
  },
  dark: {
    ink: '#F4F4F2',
    inkMuted: '#A3A6AD',
    inkFaint: '#6B6E75',
    paper: '#0E0F11',
    surface: '#17181B',
    surfaceRaised: '#1F2024',
    line: '#2A2B30',
    spark: '#FF6B35',
    sparkSoft: '#3A1E12',
    onSpark: '#FFFFFF',
    onInk: '#0E0F11',
    success: '#3DD68C',
    warning: '#F5A524',
    danger: '#F2555A',
    info: '#5B8DEF',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type Colors = { [K in keyof (typeof palette)['light']]: string };

export const fontFamily = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const type = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '800' },
  h1: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  h3: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.4 },
} as const;

export const space = [0, 4, 8, 12, 16, 20, 24, 32, 40, 56] as const;
export const gutter = 16;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const elevation = {
  e1: { y: 1, blur: 3, opacity: 0.08 },
  e2: { y: 4, blur: 12, opacity: 0.12 },
  e3: { y: 12, blur: 32, opacity: 0.18 },
} as const;

export const motion = { fast: 150, base: 200, radarPulse: 1600 } as const;

export const sizes = { buttonPrimary: 52, buttonSecondary: 44, input: 52, otpBox: 56, categoryIcon: 72 } as const;
