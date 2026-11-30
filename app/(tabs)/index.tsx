import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, IconButton, Section, Text, tap } from '@/components/ui';
import { ListingCard, ListingCardSkeleton } from '@/components/ListingCard';
import { Logo } from '@/components/Logo';
import { CATEGORIES } from '@/lib/catalog';
import { fetchListings, fetchListingsByIds, PAGE, type ListingWithSeller } from '@/lib/api';
import { radius, space, useColors } from '@/lib/theme';
import { useGrid } from '@/hooks/useGrid';
import { useRecent } from '@/hooks/useRecent';
import { useInbox } from '@/hooks/useInbox';
import { useAuth } from '@/stores/auth';

export default function Home() {
  const c = useColors();
  const grid = useGrid();
  const profile = useAuth((s) => s.profile);
  const unreadNotes = useInbox((s) => s.unreadNotifications);
  const recentIds = useRecent((s) => s.ids);

  const [items, setItems] = useState<ListingWithSeller[]>([]);
  const [wanted, setWanted] = useState<ListingWithSeller[]>([]);
  const [recent, setRecent] = useState<ListingWithSeller[]>([]);
  const [page, setPage] = useState(0);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async (reset: boolean) => {
    try {
      const next = reset ? 0 : page + 1;
      const [rows, w] = await Promise.all([
        fetchListings({ kind: 'offer' }, next),
        reset ? fetchListings({ kind: 'wanted' }, 0) : Promise.resolve(null),
      ]);
      setItems((prev) => (reset ? rows : [...prev, ...rows.filter((r) => !prev.some((p) => p.id === r.id))]));
      if (w) setWanted(w.slice(0, 10));
      setPage(next); setDone(rows.length < PAGE); setError(false);
    } catch { setError(true); }
    setLoading(false); setRefreshing(false);
  }, [page]);

  useEffect(() => { load(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fetchListingsByIds(recentIds.slice(0, 8)).then(setRecent).catch(() => {}); }, [recentIds]);

  const firstName = profile?.full_name.split(' ')[0] ?? '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const header = (
    <View>
      <View style={styles.top}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <Logo size={34} />
          <View style={{ flex: 1 }}>
            <Text variant="small" color="textMuted">{greeting}{firstName ? `, ${firstName}` : ''}</Text>
            <Text variant="heading" numberOfLines={1}>What are you looking for?</Text>
          </View>
        </View>
        <IconButton icon="notifications-outline" label="Notifications" badge={unreadNotes}
          onPress={() => router.push('/notifications')} />
      </View>

      <Pressable onPress={() => { tap(); router.push('/search?focus=1'); }} accessibilityRole="search"
        style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search" size={19} color={c.textFaint} />
        <Text color="textFaint" style={{ marginLeft: 10 }}>Search textbooks, phones, rooms…</Text>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -grid.pad }}
        contentContainerStyle={{ paddingHorizontal: grid.pad, gap: space.md, paddingTop: space.xl }}>
        {CATEGORIES.map((cat) => (
          <Pressable key={cat.key} onPress={() => { tap(); router.push(`/search?category=${cat.key}`); }}
            accessibilityRole="button" accessibilityLabel={cat.label} style={styles.cat}>
            <View style={[styles.catIcon, { backgroundColor: cat.tint + '1F' }]}>
              <Ionicons name={cat.icon} size={24} color={cat.tint} />
            </View>
            <Text variant="small" numberOfLines={2} style={{ textAlign: 'center', marginTop: 6 }}>
              {cat.label.split(' ')[0]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {wanted.length > 0 && (
        <Section title="Wanted on campus" action="See all" onAction={() => router.push('/search?kind=wanted')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -grid.pad }}
            contentContainerStyle={{ paddingHorizontal: grid.pad, gap: space.md }}>
            {wanted.map((w) => (
              <Pressable key={w.id} onPress={() => router.push(`/listing/${w.id}`)} accessibilityRole="button"
                style={[styles.wanted, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="search" size={14} color={c.info} />
                  <Text variant="label" color="info">WANTED</Text>
                </View>
                <Text variant="bodyStrong" numberOfLines={2} style={{ marginTop: 6 }}>{w.title}</Text>
                <Text variant="small" color="textMuted" numberOfLines={1} style={{ marginTop: 'auto' }}>
                  {w.seller.full_name.split(' ')[0]} · {w.price != null ? `up to GH₵${Number(w.price).toLocaleString('en-GH')}` : 'any budget'}
                </Text>
              </Pressable>
            ))}
            <Pressable onPress={() => router.push('/sell?kind=wanted')} accessibilityRole="button"
              style={[styles.wanted, { backgroundColor: c.brandSoft, borderColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="add-circle-outline" size={28} color={c.text} />
              <Text variant="smallStrong" style={{ marginTop: 6, textAlign: 'center' }}>Post what{'\n'}you need</Text>
            </Pressable>
          </ScrollView>
        </Section>
      )}

      {recent.length > 0 && (
        <Section title="Recently viewed">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -grid.pad }}
            contentContainerStyle={{ paddingHorizontal: grid.pad, gap: space.md }}>
            {recent.map((r) => <ListingCard key={r.id} item={r} width={130} compact />)}
          </ScrollView>
        </Section>
      )}

      <View style={{ marginTop: space.xxl, marginBottom: space.md }}>
        <Text variant="heading">Fresh on Passify Market</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        key={grid.columns}
        data={loading ? [] : items}
        numColumns={grid.columns}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingBottom: 120 }}
        columnWrapperStyle={{ gap: grid.gap, marginBottom: space.xl }}
        renderItem={({ item }) => <ListingCard item={item} width={grid.cardWidth} />}
        onEndReached={() => { if (!done && !loading) load(false); }}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.brand}
          onRefresh={() => { setRefreshing(true); load(true); }} />}
        ListEmptyComponent={loading ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: grid.gap }}>
            {Array.from({ length: grid.columns * 2 }).map((_, i) => <ListingCardSkeleton key={i} width={grid.cardWidth} />)}
          </View>
        ) : error ? (
          <Empty icon="cloud-offline-outline" title="Couldn't load listings" body="Check your connection and pull down to try again." />
        ) : (
          <Empty icon="storefront-outline" title="Nothing here yet"
            body="Be the first to sell something to your classmates." action="Post a listing" onAction={() => router.push('/sell')} />
        )}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingTop: space.md, gap: space.sm },
  search: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 16, marginTop: space.lg },
  cat: { width: 72, alignItems: 'center' },
  catIcon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  wanted: { width: 168, height: 122, borderRadius: radius.lg, borderWidth: 1, padding: space.md },
});
