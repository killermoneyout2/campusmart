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
  brand: string;       // Passify Market coral: buttons, active states
  onBrand: string;     // text and icons on coral
  brandSoft: string;   // coral tint backgrounds
  ink: string;         // deep night: headers, dark buttons
  onInk: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;        // Passify purple: verified badges, wanted posts
  overlay: string;
  shadow: string;
};

// Passify Market: its own coral, with Passify purple (#534AB7) as the family
// accent (verified badges, wanted posts), like Passify Agora does with gold.
// Button coral is deepened to #D24125 so white text passes WCAG AA (4.6:1);
// the brighter #F0573A is used only where there is no small text (the icon).
const light: Palette = {
  bg: '#FBF8F6',
  surface: '#FFFFFF',
  surfaceAlt: '#F5EEEB',
  border: '#EBE1DD',
  text: '#1C1414',
  textMuted: '#6A5D59',
  textFaint: '#9E908C',
  brand: '#D24125',
  onBrand: '#FFFFFF',
  brandSoft: '#FFEDE8',
  ink: '#1C1414',
  onInk: '#FFFFFF',
  success: '#1D9E75',
  successSoft: '#E1F5EE',
  danger: '#B3261E',
  dangerSoft: '#FBE4E2',
  info: '#534AB7',
  overlay: 'rgba(28,20,20,0.55)',
  shadow: 'rgba(28,20,20,0.12)',
};

const dark: Palette = {
  bg: '#140F0E',
  surface: '#1F1817',
  surfaceAlt: '#2B2220',
  border: '#3A2E2B',
  text: '#F7F1EF',
  textMuted: '#B9AAA5',
  textFaint: '#7F716C',
  brand: '#FF7A5C',
  onBrand: '#1C1414',
  brandSoft: '#3D211A',
  ink: '#F7F1EF',
  onInk: '#1C1414',
  success: '#3FCB9C',
  successSoft: '#123A2E',
  danger: '#FF8A80',
  dangerSoft: '#3D1A1A',
  info: '#A59EF0',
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
