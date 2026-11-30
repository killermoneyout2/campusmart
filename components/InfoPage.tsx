import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Header, Screen, Text } from '@/components/ui';
import { space, useColors } from '@/lib/theme';

export type Block = { h?: string; p?: string; icon?: React.ComponentProps<typeof Ionicons>['name']; list?: string[] };

// Simple text page used by the safety tips, rules and privacy policy.
export function InfoPage({ title, intro, updated, blocks }: { title: string; intro?: string; updated?: string; blocks: Block[] }) {
  const c = useColors();
  return (
    <Screen scroll>
      <Header title="" />
      <Text variant="title">{title}</Text>
      {updated && <Text variant="small" color="textFaint" style={{ marginTop: 4 }}>Last updated {updated}</Text>}
      {intro && <Text color="textMuted" style={{ marginTop: space.md }}>{intro}</Text>}
      {blocks.map((b, i) => (
        <View key={i} style={{ marginTop: space.xl }}>
          {b.h && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: space.sm }}>
              {b.icon && (
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={b.icon} size={18} color={c.text} />
                </View>
              )}
              <Text variant="heading" style={{ flex: 1 }}>{b.h}</Text>
            </View>
          )}
          {b.p && <Text>{b.p}</Text>}
          {b.list?.map((item, j) => (
            <View key={j} style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <Text color="textMuted">•</Text>
              <Text style={{ flex: 1 }}>{item}</Text>
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}
