// Passify Market UI primitives. Everything takes colours from the theme.
import React, { ReactNode, useEffect, useRef } from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleProp, StyleSheet, Text as RNText, TextInput, TextInputProps, TextProps, TextStyle,
  View, ViewStyle,
} from 'react-native';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { font, radius, space, type, useColors, type Palette } from '@/lib/theme';
import { initials } from '@/lib/catalog';
import { photoUrl } from '@/lib/supabase';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const tap = (kind: 'light' | 'medium' | 'success' | 'warning' = 'light') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else if (kind === 'warning') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
};

// ── Text ───────────────────────────────────────────────────────────────────
type Variant = keyof typeof type;
export function Text({ variant = 'body', color, style, ...rest }:
  TextProps & { variant?: Variant; color?: keyof Palette | string }) {
  const c = useColors();
  const resolved = color ? ((c as Record<string, string>)[color] ?? color) : c.text;
  return <RNText {...rest} style={[type[variant] as TextStyle, { color: resolved }, style]} />;
}

// ── Screen ─────────────────────────────────────────────────────────────────
export function Screen({ children, scroll, edges = ['top'], style, contentStyle, refreshControl, keyboard }: {
  children: ReactNode; scroll?: boolean; edges?: Edge[]; style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>; refreshControl?: React.ReactElement<any>; keyboard?: boolean;
}) {
  const c = useColors();
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[{ padding: space.lg, paddingBottom: 120 }, contentStyle]}
      keyboardShouldPersistTaps="handled" refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}>
      <View style={styles.maxWidth}>{children}</View>
    </ScrollView>
  ) : <View style={[{ flex: 1 }, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: c.bg }, style]}>
      {keyboard ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{body}</KeyboardAvoidingView>
      ) : body}
    </SafeAreaView>
  );
}

// ── Header with back button ───────────────────────────────────────────────
export function Header({ title, right, back = true, transparent }: {
  title?: string; right?: ReactNode; back?: boolean; transparent?: boolean;
}) {
  const c = useColors();
  return (
    <View style={[styles.header, { backgroundColor: transparent ? 'transparent' : c.bg }]}>
      {back ? (
        <IconButton icon="chevron-back" label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      ) : <View style={{ width: 44 }} />}
      <Text variant="heading" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{title ?? ''}</Text>
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function IconButton({ icon, onPress, label, size = 22, color, filled, badge }: {
  icon: IconName; onPress?: () => void; label: string; size?: number; color?: string; filled?: boolean; badge?: number;
}) {
  const c = useColors();
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.iconBtn, filled && { backgroundColor: c.surface, ...shadow(c) }, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={size} color={color ?? c.text} />
      {!!badge && badge > 0 && (
        <View style={[styles.badge, { backgroundColor: c.danger }]}>
          <RNText style={styles.badgeText}>{badge > 9 ? '9+' : badge}</RNText>
        </View>
      )}
    </Pressable>
  );
}

// ── Button ─────────────────────────────────────────────────────────────────
export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, size = 'lg' }: {
  title: string; onPress?: () => void; variant?: 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; size?: 'md' | 'lg';
}) {
  const c = useColors();
  const bg = { primary: c.brand, dark: c.ink, secondary: c.surfaceAlt, ghost: 'transparent', danger: c.dangerSoft }[variant];
  const fg = { primary: c.onBrand, dark: c.onInk, secondary: c.text, ghost: c.text, danger: c.danger }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={() => { if (off) return; tap(variant === 'primary' ? 'medium' : 'light'); onPress?.(); }}
      accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, height: size === 'lg' ? 52 : 42,
        opacity: off ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} />}
          <RNText style={{ color: fg, fontFamily: font.bold, fontSize: size === 'lg' ? 16 : 14 }}>{title}</RNText>
        </>
      )}
    </Pressable>
  );
}

// ── Input ──────────────────────────────────────────────────────────────────
export function Input({ label, error, hint, icon, style, right, ...rest }: TextInputProps & {
  label?: string; error?: string | null; hint?: string; icon?: IconName; right?: ReactNode;
}) {
  const c = useColors();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{ marginBottom: space.lg }}>
      {label && <Text variant="smallStrong" color="textMuted" style={{ marginBottom: 6 }}>{label}</Text>}
      <View style={[styles.input, {
        backgroundColor: c.surface, borderColor: error ? c.danger : focused ? c.brand : c.border,
        minHeight: rest.multiline ? 110 : 52, alignItems: rest.multiline ? 'flex-start' : 'center' }]}>
        {icon && <Ionicons name={icon} size={18} color={c.textFaint} style={{ marginRight: 10, marginTop: rest.multiline ? 14 : 0 }} />}
        <TextInput
          placeholderTextColor={c.textFaint}
          {...rest}
          onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
          style={[{ flex: 1, color: c.text, fontFamily: font.body, fontSize: 16,
            paddingVertical: rest.multiline ? 14 : 0, textAlignVertical: rest.multiline ? 'top' : 'center',
            ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as object : {}) }, style]}
        />
        {right}
      </View>
      {error ? <Text variant="small" color="danger" style={{ marginTop: 6 }}>{error}</Text>
        : hint ? <Text variant="small" color="textFaint" style={{ marginTop: 6 }}>{hint}</Text> : null}
    </View>
  );
}

// ── Chip ───────────────────────────────────────────────────────────────────
export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  const c = useColors();
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.chip, {
        backgroundColor: active ? c.ink : c.surface, borderColor: active ? c.ink : c.border, opacity: pressed ? 0.8 : 1 }]}>
      {icon && <Ionicons name={icon} size={15} color={active ? c.onInk : c.textMuted} style={{ marginRight: 6 }} />}
      <RNText style={{ color: active ? c.onInk : c.text, fontFamily: font.semibold, fontSize: 13 }}>{label}</RNText>
    </Pressable>
  );
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'brand' | 'success' | 'danger' }) {
  const c = useColors();
  const map = { neutral: [c.surfaceAlt, c.textMuted], brand: [c.brandSoft, c.text], success: [c.successSoft, c.success], danger: [c.dangerSoft, c.danger] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <RNText style={{ color: fg, fontFamily: font.semibold, fontSize: 11, letterSpacing: 0.3 }}>{label}</RNText>
    </View>
  );
}

// ── Card ───────────────────────────────────────────────────────────────────
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base = [styles.card, { backgroundColor: c.surface, borderColor: c.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button"
      style={({ pressed }) => [...base, pressed && { opacity: 0.85 }]}>{children}</Pressable>
  );
}

export function Row({ icon, label, value, onPress, danger, last }: {
  icon: IconName; label: string; value?: string; onPress?: () => void; danger?: boolean; last?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
        pressed && { backgroundColor: c.surfaceAlt }]}>
      <View style={[styles.rowIcon, { backgroundColor: danger ? c.dangerSoft : c.surfaceAlt }]}>
        <Ionicons name={icon} size={18} color={danger ? c.danger : c.text} />
      </View>
      <Text variant="bodyStrong" color={danger ? 'danger' : 'text'} style={{ flex: 1 }}>{label}</Text>
      {value ? <Text variant="small" color="textMuted" style={{ marginRight: 6 }}>{value}</Text> : null}
      {!danger && <Ionicons name="chevron-forward" size={18} color={c.textFaint} />}
    </Pressable>
  );
}

// ── Avatar ─────────────────────────────────────────────────────────────────
export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const c = useColors();
  const src = photoUrl(url, 'avatars');
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.brandSoft,
      alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {src ? <Image source={src} style={{ width: size, height: size }} contentFit="cover" transition={150} />
        : <RNText style={{ color: c.text, fontFamily: font.heading, fontSize: size * 0.38 }}>{initials(name)}</RNText>}
    </View>
  );
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} size={size} color={c.brand}
          name={rating >= i ? 'star' : rating >= i - 0.5 ? 'star-half' : 'star-outline'} />
      ))}
    </View>
  );
}

// ── Empty state and loading ────────────────────────────────────────────────
export function Empty({ icon, title, body, action, onAction }: {
  icon: IconName; title: string; body?: string; action?: string; onAction?: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.brandSoft }]}>
        <Ionicons name={icon} size={30} color={c.text} />
      </View>
      <Text variant="heading" style={{ textAlign: 'center', marginTop: space.lg }}>{title}</Text>
      {body && <Text color="textMuted" style={{ textAlign: 'center', marginTop: 6, maxWidth: 300 }}>{body}</Text>}
      {action && <Button title={action} onPress={onAction} size="md" style={{ marginTop: space.xl, paddingHorizontal: 24 }} />}
    </View>
  );
}

export function Skeleton({ width, height, radius: r = radius.md, style }: {
  width?: number | `${number}%`; height: number; radius?: number; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ width: width ?? '100%', height, borderRadius: r, backgroundColor: c.surfaceAlt, opacity: pulse }, style]} />;
}

export function Loading() {
  const c = useColors();
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={c.brand} size="large" /></View>;
}

export function Section({ title, action, onAction, children, style }: {
  title: string; action?: string; onAction?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ marginTop: space.xxl }, style]}>
      <View style={styles.sectionHead}>
        <Text variant="heading">{title}</Text>
        {action && (
          <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
            <Text variant="smallStrong" color="textMuted">{action}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export const shadow = (c: Palette): ViewStyle => Platform.select({
  web: { boxShadow: `0 6px 24px ${c.shadow}` } as ViewStyle,
  default: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
})!;

const styles = StyleSheet.create({
  maxWidth: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 10, fontFamily: font.bold },
  button: { borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  input: { borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, flexDirection: 'row' },
  chip: { flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, marginRight: 8 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, minHeight: 56, gap: 12 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 56, paddingHorizontal: space.xl },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
});
