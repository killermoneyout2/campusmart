import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Empty, Header, Loading, Tag, Text } from '@/components/ui';
import { formatPrice, timeAgo } from '@/lib/catalog';
import { fetchMyListings, type ListingWithSeller } from '@/lib/api';
import { photoUrl } from '@/lib/supabase';
import { radius, space, useColors } from '@/lib/theme';
import { useGrid } from '@/hooks/useGrid';
import { useUserId } from '@/stores/auth';

const TABS = [
  { key: 'live', label: 'Live', match: (s: string) => s === 'active' || s === 'reserved' },
  { key: 'sold', label: 'Sold', match: (s: string) => s === 'sold' },
  { key: 'hidden', label: 'Removed', match: (s: string) => s === 'hidden' },
] as const;

export default function MyListings() {
  const c = useColors();
  const grid = useGrid();
  const me = useUserId()!;
  const [items, setItems] = useState<ListingWithSeller[] | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('live');

  useFocusEffect(useCallback(() => { fetchMyListings(me).then(setItems).catch(() => setItems([])); }, [me]));

  const shown = (items ?? []).filter((i) => TABS.find((t) => t.key === tab)!.match(i.status));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="My listings" right={<Pressable onPress={() => router.push('/sell')} hitSlop={8} accessibilityLabel="New listing">
        <Ionicons name="add-circle" size={28} color={c.text} /></Pressable>} />
      <View style={{ flexDirection: 'row', paddingHorizontal: grid.pad + grid.sidePad, marginBottom: space.md }}>
        {TABS.map((t) => (
          <Chip key={t.key} label={`${t.label} · ${(items ?? []).filter((i) => t.match(i.status)).length}`}
            active={tab === t.key} onPress={() => setTab(t.key)} />
        ))}
      </View>
      {items === null ? <Loading /> : (
        <FlatList data={shown} keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingBottom: 80, gap: space.md }}
          renderItem={({ item }) => {
            const img = photoUrl(item.photos[0]);
            return (
              <Pressable onPress={() => router.push(`/listing/${item.id}`)} accessibilityRole="button"
                style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={[styles.thumb, { backgroundColor: c.surfaceAlt }]}>
                  {img ? <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Ionicons name="pricetag-outline" size={22} color={c.textFaint} />}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 4 }}>
                    {item.kind === 'wanted' && <Tag label="WANTED" tone="brand" />}
                    {item.status === 'reserved' && <Tag label="RESERVED" />}
                    {item.status === 'hidden' && <Tag label="REMOVED" tone="danger" />}
                  </View>
                  <Text variant="bodyStrong" numberOfLines={1}>{item.title}</Text>
                  <Text variant="small" color="textMuted">{formatPrice(item)} · {item.view_count} views · {timeAgo(item.created_at)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
              </Pressable>
            );
          }}
          ListEmptyComponent={tab === 'live' ? (
            <Empty icon="pricetags-outline" title="Nothing for sale yet" body="Old textbooks, a lamp you don't use, a spare charger: someone on campus needs it."
              action="Post a listing" onAction={() => router.push('/sell')} />
          ) : <Empty icon={tab === 'sold' ? 'checkmark-done-outline' : 'eye-off-outline'} title={tab === 'sold' ? 'No sales yet' : 'Nothing removed'} />}
          ListFooterComponent={tab === 'live' && shown.length > 0 ? (
            <Button title="Post another listing" variant="secondary" icon="add" onPress={() => router.push('/sell')} style={{ marginTop: space.md }} />
          ) : null}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  thumb: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
