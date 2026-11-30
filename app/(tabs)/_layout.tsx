import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shadow, tap } from '@/components/ui';
import { font, useColors } from '@/lib/theme';
import { useUnreadChats } from '@/hooks/useInbox';
import { useUserId } from '@/stores/auth';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function TabsLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const me = useUserId();
  const unread = useUnreadChats(me);
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 8 : 10);

  const icon = (name: IconName, active: IconName) => ({ color, focused }: { color: import('react-native').ColorValue; focused: boolean }) =>
    <Ionicons name={focused ? active : name} size={24} color={color as string} />;

  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.text,
      tabBarInactiveTintColor: c.textFaint,
      tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11 },
      tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, height: 58 + bottom, paddingBottom: bottom, paddingTop: 6 },
      sceneStyle: { backgroundColor: c.bg },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('search-outline', 'search') }} />
      <Tabs.Screen name="sell-tab" options={{
        title: 'Sell',
        tabBarButton: () => (
          <View style={styles.sellSlot}>
            <Pressable onPress={() => { tap('medium'); router.push('/sell'); }} accessibilityRole="button"
              accessibilityLabel="Sell something"
              style={({ pressed }) => [styles.sell, { backgroundColor: c.brand, borderColor: c.surface, ...shadow(c) },
                pressed && { transform: [{ scale: 0.94 }] }]}>
              <Ionicons name="add" size={30} color={c.onBrand} />
            </Pressable>
          </View>
        ),
      }} listeners={{ tabPress: (e) => { e.preventDefault(); router.push('/sell'); } }} />
      <Tabs.Screen name="inbox" options={{
        title: 'Inbox', tabBarIcon: icon('chatbubbles-outline', 'chatbubbles'),
        tabBarBadge: unread > 0 ? unread : undefined,
        tabBarBadgeStyle: { backgroundColor: c.danger, fontFamily: font.bold, fontSize: 10 },
      }} />
      <Tabs.Screen name="profile" options={{ title: 'Me', tabBarIcon: icon('person-circle-outline', 'person-circle') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  sellSlot: { flex: 1, alignItems: 'center' },
  sell: { width: 58, height: 58, borderRadius: 29, marginTop: -18, alignItems: 'center', justifyContent: 'center', borderWidth: 4 },
});
