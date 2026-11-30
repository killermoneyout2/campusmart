import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { radius, space, useColors } from '@/lib/theme';

const SLIDES = [
  { icon: 'storefront-outline', title: 'Your campus marketplace',
    body: 'Buy and sell textbooks, notes, electronics, clothes and more with students and staff at Lancaster University Ghana.' },
  { icon: 'shield-checkmark-outline', title: 'Only verified school accounts',
    body: 'Everyone signs up with a Lancaster University Ghana email, so you always know you\'re dealing with someone from campus.' },
  { icon: 'chatbubbles-outline', title: 'Chat, meet, done',
    body: 'Message the seller in the app, meet somewhere on campus, and pay by MoMo or cash when you have the item in hand.' },
] as const;

export default function Welcome() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 720);
  const [i, setI] = useState(0);
  const [h, setH] = useState(0);
  const list = useRef<FlatList>(null);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.top}>
        <Logo size={36} withName />
        <Pressable onPress={() => router.push('/(auth)/sign-in')} hitSlop={10} accessibilityRole="button">
          <Text variant="bodyStrong" color="textMuted">Sign in</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: 'center' }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
        <FlatList
          ref={list} data={SLIDES} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          style={{ width: w }} keyExtractor={(s) => s.title}
          onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}
          onScroll={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))} scrollEventThrottle={64}
          renderItem={({ item }) => (
            <View style={{ width: w, height: h || undefined, paddingHorizontal: space.xxl, justifyContent: 'center' }}>
              <View style={[styles.art, { backgroundColor: c.brandSoft }]}>
                <View style={[styles.artInner, { backgroundColor: c.brand }]}>
                  <Ionicons name={item.icon} size={64} color={c.onBrand} />
                </View>
              </View>
              <Text variant="hero" style={{ marginTop: space.xxxl }}>{item.title}</Text>
              <Text color="textMuted" style={{ marginTop: space.md, fontSize: 16, lineHeight: 24 }}>{item.body}</Text>
            </View>
          )}
        />
      </View>

      <View style={styles.dots}>
        {SLIDES.map((s, n) => (
          <Pressable key={s.title} onPress={() => list.current?.scrollToIndex({ index: n })} hitSlop={6}
            accessibilityLabel={`Slide ${n + 1}`}>
            <View style={[styles.dot, { backgroundColor: n === i ? c.text : c.border, width: n === i ? 22 : 8 }]} />
          </Pressable>
        ))}
      </View>

      <View style={styles.actions}>
        <Button title="Create my account" onPress={() => router.push('/(auth)/sign-up')} />
        <Button title="I already have an account" variant="ghost" onPress={() => router.push('/(auth)/sign-in')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xl, paddingVertical: space.md },
  art: { width: 180, height: 180, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  artInner: { width: 120, height: 120, borderRadius: 34, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: space.xl },
  dot: { height: 8, borderRadius: radius.pill },
  actions: { paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.sm, width: '100%', maxWidth: 520, alignSelf: 'center' },
});
