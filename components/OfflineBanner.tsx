import { View } from 'react-native';
import { useNetworkState } from 'expo-network';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui';
import { useColors } from '@/lib/theme';

export function OfflineBanner() {
  const net = useNetworkState();
  const insets = useSafeAreaInsets();
  const c = useColors();
  if (net.isConnected !== false) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 6, left: 16, right: 16, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.ink,
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 }}>
        <Ionicons name="cloud-offline-outline" size={16} color={c.onInk} />
        <Text variant="smallStrong" color={c.onInk}>You're offline. Showing what was loaded.</Text>
      </View>
    </View>
  );
}
