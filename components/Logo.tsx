import { View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '@/components/ui';

export function Logo({ size = 40, withName, onDark }: { size?: number; withName?: boolean; onDark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Image source={require('@/assets/logo.png')} style={{ width: size, height: size, borderRadius: size * 0.22 }}
        accessibilityLabel="Passify Market" />
      {withName && (
        <Text variant="heading" color={onDark ? '#FFFFFF' : 'text'} style={{ fontSize: size * 0.5, lineHeight: size * 0.6 }}>
          Passify Market
        </Text>
      )}
    </View>
  );
}
