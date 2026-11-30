// Passify Market design tokens and theme. Every screen reads colours through
// useColors()/useThemedStyles(), so light and dark mode stay in step.
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { prefs } from '@/lib/prefs';

export type Palette = {
  bg: string;          // screen background
  surface: string;     // cards, sheets, tab bar
  surfaceAlt: string;  // inputs, chips, image placeholders
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  brand: string;       // Passify purple: buttons, active states
  onBrand: string;     // text and icons on purple
  brandSoft: string;   // purple tint backgrounds
  ink: string;         // deep night: headers, dark buttons
  onInk: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  overlay: string;
  shadow: string;
};

// Passify brand: purple #534AB7, green #1D9E75, deep night #1A1830, cream #FAF9F6.
const light: Palette = {
  bg: '#FAF9F6',
  surface: '#FFFFFF',
  surfaceAlt: '#F1EFF8',
  border: '#E4E1EE',
  text: '#1A1830',
  textMuted: '#5E5A75',
  textFaint: '#928EA6',
  brand: '#534AB7',
  onBrand: '#FFFFFF',
  brandSoft: '#EEEDFE',
  ink: '#1A1830',
  onInk: '#FFFFFF',
  success: '#1D9E75',
  successSoft: '#E1F5EE',
  danger: '#C9384A',
  dangerSoft: '#FCE6E9',
  info: '#1D9E75',
  overlay: 'rgba(26,24,48,0.55)',
  shadow: 'rgba(26,24,48,0.12)',
};

const dark: Palette = {
  bg: '#100F1E',
  surface: '#1A1830',
  surfaceAlt: '#26233F',
  border: '#33304F',
  text: '#F3F2FA',
  textMuted: '#ABA7C4',
  textFaint: '#76728F',
  brand: '#8F87F0',
  onBrand: '#100F1E',
  brandSoft: '#2A2654',
  ink: '#F3F2FA',
  onInk: '#1A1830',
  success: '#3FCB9C',
  successSoft: '#123A2E',
  danger: '#F2707F',
  dangerSoft: '#3D1A22',
  info: '#3FCB9C',
  overlay: 'rgba(0,0,0,0.65)',
  shadow: 'rgba(0,0,0,0.5)',
};

export const palettes = { light, dark };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const font = {
  display: 'Sora_800ExtraBold',
  heading: 'Sora_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const type = {
  hero:    { fontFamily: font.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.6 },
  title:   { fontFamily: font.heading, fontSize: 23, lineHeight: 29, letterSpacing: -0.4 },
  heading: { fontFamily: font.heading, fontSize: 18, lineHeight: 24 },
  body:    { fontFamily: font.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22 },
  small:   { fontFamily: font.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18 },
  label:   { fontFamily: font.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  price:   { fontFamily: font.heading, fontSize: 17, lineHeight: 22 },
} as const;

export type ThemePref = 'system' | 'light' | 'dark';

type ThemeState = { pref: ThemePref; setPref: (p: ThemePref) => void };

export const useThemeStore = create<ThemeState>((set) => ({
  pref: 'system',
  setPref: (pref) => { set({ pref }); prefs.set('theme', pref); },
}));

prefs.get('theme').then((v) => {
  if (v === 'light' || v === 'dark' || v === 'system') useThemeStore.setState({ pref: v });
});

export function useScheme(): 'light' | 'dark' {
  const system = useColorScheme();
  const pref = useThemeStore((s) => s.pref);
  if (pref === 'system') return system === 'dark' ? 'dark' : 'light';
  return pref;
}

export function useColors(): Palette {
  return palettes[useScheme()];
}

export function useThemedStyles<T>(make: (c: Palette) => T): T {
  const c = useColors();
  return useMemo(() => make(c), [c, make]);
}
