// CampusMart design tokens and theme. Every screen reads colours through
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
  brand: string;       // CampusMart gold: buttons, active states
  onBrand: string;     // text and icons on gold
  brandSoft: string;   // gold tint backgrounds
  ink: string;         // deep brown: headers, dark buttons
  onInk: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  overlay: string;
  shadow: string;
};

const light: Palette = {
  bg: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceAlt: '#F2ECE2',
  border: '#E7DFD2',
  text: '#1A1208',
  textMuted: '#6B5E4E',
  textFaint: '#9C8F7D',
  brand: '#D4A017',
  onBrand: '#1A1208',
  brandSoft: '#FBF1D3',
  ink: '#1A1208',
  onInk: '#FFFFFF',
  success: '#17875E',
  successSoft: '#DDF3EA',
  danger: '#C93C3C',
  dangerSoft: '#FBE3E3',
  info: '#2F5FC4',
  overlay: 'rgba(26,18,8,0.55)',
  shadow: 'rgba(26,18,8,0.10)',
};

const dark: Palette = {
  bg: '#120E08',
  surface: '#1D1810',
  surfaceAlt: '#2A2318',
  border: '#382E21',
  text: '#F6F0E6',
  textMuted: '#B3A691',
  textFaint: '#7F7362',
  brand: '#E8B425',
  onBrand: '#1A1208',
  brandSoft: '#3A2E10',
  ink: '#F6F0E6',
  onInk: '#1A1208',
  success: '#3CC68E',
  successSoft: '#143327',
  danger: '#F06A6A',
  dangerSoft: '#3A1A1A',
  info: '#7FA4FF',
  overlay: 'rgba(0,0,0,0.65)',
  shadow: 'rgba(0,0,0,0.5)',
};

export const palettes = { light, dark };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const font = {
  display: 'Syne_800ExtraBold',
  heading: 'Syne_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const type = {
  hero:    { fontFamily: font.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.8 },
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
