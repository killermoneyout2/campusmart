import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Empty, Input, Text, tap } from '@/components/ui';
import { ListingCard, ListingCardSkeleton } from '@/components/ListingCard';
import { CATEGORIES, CONDITIONS, categoryOf } from '@/lib/catalog';
import { fetchListings, PAGE, type Filters, type ListingWithSeller } from '@/lib/api';
import { font, radius, space, useColors } from '@/lib/theme';
import { useGrid } from '@/hooks/useGrid';
import type { CategoryKey, ListingKind } from '@/types/database';

const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'price_asc', label: 'Price: low to high' },
  { key: 'price_desc', label: 'Price: high to low' },
] as const;

export default function Search() {
  const c = useColors();
  const grid = useGrid();
  const params = useLocalSearchParams<{ category?: CategoryKey; kind?: ListingKind; focus?: string }>();
  const [text, setText] = useState('');
  const [f, setF] = useState<Filters>({ sort: 'newest' });
  const [items, setItems] = useState<ListingWithSeller[]>([]);
  const [page, setPage] = useState(0);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState(false);
  const input = useRef<TextInput>(null);
  const reqId = useRef(0);

  // Arriving from a category tile or "See all wanted"
  useEffect(() => {
    setF((prev) => ({ ...prev, category: params.category ?? null, kind: params.kind ?? null }));
    if (params.focus) setTimeout(() => input.current?.focus(), 250);
  }, [params.category, params.kind, params.focus]);

  const run = useCallback(async (filters: Filters, reset: boolean, p: number) => {
    const id = ++reqId.current;
    if (reset) setLoading(true);
    try {
      const rows = await fetchListings(filters, p);
      if (id !== reqId.current) return;
      setItems((prev) => (reset ? rows : [...prev, ...rows]));
      setPage(p); setDone(rows.length < PAGE);
    } catch { if (id === reqId.current && reset) setItems([]); }
    if (id === reqId.current) setLoading(false);
  }, []);

  // Search as you type (debounced) and whenever a filter changes
  useEffect(() => {
    const t = setTimeout(() => run({ ...f, q: text }, true, 0), text ? 300 : 0);
    return () => clearTimeout(t);
  }, [text, f, run]);

  const activeCount = [f.condition, f.minPrice, f.maxPrice, f.sort !== 'newest' ? f.sort : null]
    .filter((x) => x != null).length;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: grid.pad + grid.sidePad, paddingTop: space.md }}>
        <View style={[styles.box, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="search" size={19} color={c.textFaint} />
          <TextInput ref={input} value={text} onChangeText={setText} placeholder="Search Passify Market"
            placeholderTextColor={c.textFaint} returnKeyType="search" autoCorrect={false}
            style={{ flex: 1, marginLeft: 10, color: c.text, fontFamily: font.body, fontSize: 16, height: '100%' }} />
          {text ? (
            <Pressable onPress={() => setText('')} hitSlop={10} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={19} color={c.textFaint} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingVertical: space.md }}>
        <Chip label={activeCount ? `Filters · ${activeCount}` : 'Filters'} icon="options-outline" active={activeCount > 0}
          onPress={() => setSheet(true)} />
        <Chip label="Wanted" icon="search-outline" active={f.kind === 'wanted'}
          onPress={() => setF({ ...f, kind: f.kind === 'wanted' ? null : 'wanted' })} />
        <Chip label="Free" icon="gift-outline" active={!!f.freeOnly} onPress={() => setF({ ...f, freeOnly: !f.freeOnly })} />
        {CATEGORIES.map((cat) => (
          <Chip key={cat.key} label={cat.label} active={f.category === cat.key}
            onPress={() => setF({ ...f, category: f.category === cat.key ? null : cat.key })} />
        ))}
      </ScrollView>

      <FlatList
        key={grid.columns}
        data={loading ? [] : items}
        numColumns={grid.columns}
        keyExtractor={(i) => i.id}
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingBottom: 120, paddingTop: space.sm }}
        columnWrapperStyle={{ gap: grid.gap, marginBottom: space.xl }}
        ListHeaderComponent={!loading && items.length > 0 ? (
          <Text variant="small" color="textMuted" style={{ marginBottom: space.md }}>
            {items.length}{done ? '' : '+'} {items.length === 1 ? 'result' : 'results'}
            {f.category ? ` in ${categoryOf(f.category).label}` : ''}
          </Text>
        ) : null}
        renderItem={({ item }) => <ListingCard item={item} width={grid.cardWidth} />}
        onEndReached={() => { if (!done && !loading) run({ ...f, q: text }, false, page + 1); }}
        onEndReachedThreshold={0.6}
        ListEmptyComponent={loading ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: grid.gap }}>
            {Array.from({ length: grid.columns * 2 }).map((_, i) => <ListingCardSkeleton key={i} width={grid.cardWidth} />)}
          </View>
        ) : (
          <Empty icon="search-outline" title="No matches"
            body={text ? `Nothing for "${text}" yet. Post a wanted ad and sellers can find you.` : 'Try another category or fewer filters.'} />
        )}
      />

      <FilterSheet visible={sheet} value={f} onClose={() => setSheet(false)}
        onApply={(v) => { setF(v); setSheet(false); }} />
    </SafeAreaView>
  );
}

function FilterSheet({ visible, value, onClose, onApply }: {
  visible: boolean; value: Filters; onClose: () => void; onApply: (f: Filters) => void;
}) {
  const c = useColors();
  const [d, setD] = useState<Filters>(value);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  useEffect(() => {
    if (visible) { setD(value); setMin(value.minPrice?.toString() ?? ''); setMax(value.maxPrice?.toString() ?? ''); }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const num = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel="Close filters" />
      <View style={[styles.sheet, { backgroundColor: c.bg }]}>
        <View style={[styles.grab, { backgroundColor: c.border }]} />
        <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: space.xxxl }} keyboardShouldPersistTaps="handled">
          <Text variant="title">Filters</Text>

          <Text variant="smallStrong" color="textMuted" style={styles.label}>SORT BY</Text>
          <View style={styles.wrap}>
            {SORTS.map((s) => <Chip key={s.key} label={s.label} active={(d.sort ?? 'newest') === s.key} onPress={() => setD({ ...d, sort: s.key })} />)}
          </View>

          <Text variant="smallStrong" color="textMuted" style={styles.label}>CONDITION</Text>
          <View style={styles.wrap}>
            <Chip label="Any" active={!d.condition} onPress={() => setD({ ...d, condition: null })} />
            {CONDITIONS.map((x) => <Chip key={x.key} label={x.label} active={d.condition === x.key} onPress={() => setD({ ...d, condition: x.key })} />)}
          </View>

          <Text variant="smallStrong" color="textMuted" style={styles.label}>PRICE (GH₵)</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1 }}><Input placeholder="Min" value={min} onChangeText={setMin} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Input placeholder="Max" value={max} onChangeText={setMax} keyboardType="decimal-pad" /></View>
          </View>

          <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.md }}>
            <Button title="Reset" variant="secondary" style={{ flex: 1 }}
              onPress={() => { tap(); onApply({ sort: 'newest', category: value.category, kind: value.kind }); }} />
            <Button title="Show results" style={{ flex: 2 }}
              onPress={() => onApply({ ...d, minPrice: num(min), maxPrice: num(max) })} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 14 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    width: '100%', maxWidth: 640, marginHorizontal: 'auto' },
  grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 10 },
  label: { marginTop: space.xl, marginBottom: space.md, letterSpacing: 0.6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
});
