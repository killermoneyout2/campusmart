import { useCallback, useState } from 'react';
import { FlatList } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, Header, Loading } from '@/components/ui';
import { ListingCard } from '@/components/ListingCard';
import { fetchListingsByIds, type ListingWithSeller } from '@/lib/api';
import { space, useColors } from '@/lib/theme';
import { useGrid } from '@/hooks/useGrid';
import { useSavedStore } from '@/hooks/useSaved';

export default function Saved() {
  const c = useColors();
  const grid = useGrid();
  const ids = useSavedStore((s) => s.ids);
  const [items, setItems] = useState<ListingWithSeller[] | null>(null);

  useFocusEffect(useCallback(() => {
    fetchListingsByIds([...ids]).then(setItems).catch(() => setItems([]));
  }, [ids]));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Saved" />
      {items === null ? <Loading /> : (
        <FlatList key={grid.columns} data={items.filter((i) => ids.has(i.id))} numColumns={grid.columns} keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingBottom: 80, paddingTop: space.sm }}
          columnWrapperStyle={{ gap: grid.gap, marginBottom: space.xl }}
          renderItem={({ item }) => <ListingCard item={item} width={grid.cardWidth} />}
          ListEmptyComponent={<Empty icon="heart-outline" title="Nothing saved yet"
            body="Tap the heart on a listing to keep it here. We'll tell you if the price drops."
            action="Browse listings" onAction={() => router.push('/')} />} />
      )}
    </SafeAreaView>
  );
}
