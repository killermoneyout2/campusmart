import { View } from 'react-native';
import { Screen, Text } from '@/components/ui';
import { Logo } from '@/components/Logo';

// Shown only to developers who run the app without a .env file.
export function NotConfigured() {
  return (
    <Screen>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
        <Logo size={72} />
        <Text variant="title" style={{ textAlign: 'center' }}>Passify Market isn't connected yet</Text>
        <Text color="textMuted" style={{ textAlign: 'center' }}>
          Copy .env.example to .env and add the Supabase project URL and publishable key, then restart.
        </Text>
      </View>
    </Screen>
  );
}
