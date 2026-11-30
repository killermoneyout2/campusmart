import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Text } from '@/components/ui';
import { useColors } from '@/lib/theme';
import { useAuth } from '@/stores/auth';
import { SUPPORT_EMAIL } from '@/lib/catalog';

export function BannedNotice({ reason }: { reason: string | null }) {
  const c = useColors();
  const signOut = useAuth((s) => s.signOut);
  return (
    <View style={{ position: 'absolute', inset: 0, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <Ionicons name="lock-closed-outline" size={44} color={c.danger} />
      <Text variant="title" style={{ marginTop: 16, textAlign: 'center' }}>Your account is suspended</Text>
      <Text color="textMuted" style={{ marginTop: 8, textAlign: 'center', maxWidth: 340 }}>
        A Passify Market moderator suspended this account{reason ? `: ${reason}` : '.'} If you think this is a
        mistake, write to {SUPPORT_EMAIL}.
      </Text>
      <Button title="Sign out" variant="secondary" onPress={signOut} style={{ marginTop: 24, alignSelf: 'stretch' }} />
    </View>
  );
}
