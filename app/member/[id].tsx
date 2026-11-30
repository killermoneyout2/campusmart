import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Card, Chip, Empty, Header, IconButton, Loading, Stars, Text } from '@/components/ui';
import { ListingCard } from '@/components/ListingCard';
import { timeAgo } from '@/lib/catalog';
import { fetchMemberListings, fetchProfile, fetchReviews, type ListingWithSeller, type ReviewWithAuthor } from '@/lib/api';
import { choose, confirm, notify } from '@/lib/dialog';
import { friendlyError, supabase } from '@/lib/supabase';
import { space, useColors } from '@/lib/theme';
import { useGrid } from '@/hooks/useGrid';
import { useUserId } from '@/stores/auth';
import type { Profile, ProfileStats } from '@/types/database';

export default function Member() {
  const c = useColors();
  const grid = useGrid();
  const me = useUserId();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<{ profile: Profile; stats: ProfileStats } | null | undefined>(undefined);
  const [listings, setListings] = useState<ListingWithSeller[]>([]);
  const [reviews, setReviews] = useState<ReviewWithAuthor[]>([]);
  const [tab, setTab] = useState<'listings' | 'reviews'>('listings');

  useFocusEffect(useCallback(() => {
    fetchProfile(id).then(setData).catch(() => setData(null));
    fetchMemberListings(id).then(setListings).catch(() => {});
    fetchReviews(id).then(setReviews).catch(() => {});
  }, [id]));

  if (data === undefined) return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}><Loading /></SafeAreaView>;
  if (!data) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="" /><Empty icon="person-outline" title="Member not found" body="They may have left Passify Market." />
    </SafeAreaView>
  );

  const { profile: p, stats } = data;
  const isMe = p.id === me;
  const first = p.full_name.split(' ')[0];

  const more = () => choose(p.full_name, [
    { label: `Report ${first}`, run: () => router.push({ pathname: '/report', params: { member: p.id } }) },
    { label: `Block ${first}`, destructive: true, run: async () => {
      if (!(await confirm(`Block ${first}?`, 'You won\'t see each other\'s listings or be able to message each other.', { confirm: 'Block', destructive: true }))) return;
      const { error } = await supabase.from('blocks').insert({ blocker_id: me, blocked_id: p.id });
      if (error) return notify('Couldn\'t block', friendlyError(error));
      router.back();
    } },
  ]);

  const header = (
    <View>
      <View style={{ alignItems: 'center', paddingTop: space.md }}>
        <Avatar name={p.full_name} url={p.avatar_url} size={92} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.md }}>
          <Text variant="title">{p.full_name}</Text>
          <Ionicons name="checkmark-circle" size={20} color={c.success} accessibilityLabel="Verified school account" />
        </View>
        <Text color="textMuted" style={{ marginTop: 2 }}>
          {p.member_type === 'staff' ? 'Staff' : 'Student'}{p.programme ? ` · ${p.programme}` : ''}{p.year_of_study ? ` · Year ${p.year_of_study}` : ''}
        </Text>
        <Text variant="small" color="textFaint" style={{ marginTop: 2 }}>
          On Passify Market since {new Date(p.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
        </Text>
        {p.bio ? <Text style={{ marginTop: space.md, textAlign: 'center', maxWidth: 480 }}>{p.bio}</Text> : null}
      </View>

      <Card style={{ flexDirection: 'row', padding: space.lg, marginTop: space.xl }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="heading">{stats.rating ?? '–'}</Text>
          {stats.rating != null ? <Stars rating={Number(stats.rating)} size={12} /> : null}
          <Text variant="small" color="textMuted">{stats.review_count} {stats.review_count === 1 ? 'review' : 'reviews'}</Text>
        </View>
        <View style={{ width: 1, backgroundColor: c.border }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="heading">{stats.deals}</Text>
          <Text variant="small" color="textMuted">{stats.deals === 1 ? 'deal done' : 'deals done'}</Text>
        </View>
        <View style={{ width: 1, backgroundColor: c.border }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="heading">{stats.active_listings}</Text>
          <Text variant="small" color="textMuted">for sale</Text>
        </View>
      </Card>

      {isMe && (
        <Pressable onPress={() => router.push('/edit-profile')} style={{ alignSelf: 'center', marginTop: space.lg }} hitSlop={8}>
          <Text variant="smallStrong" style={{ textDecorationLine: 'underline' }}>Edit profile</Text>
        </Pressable>
      )}

      <View style={{ flexDirection: 'row', marginTop: space.xl, marginBottom: space.lg }}>
        <Chip label={`Listings · ${listings.length}`} active={tab === 'listings'} onPress={() => setTab('listings')} />
        <Chip label={`Reviews · ${reviews.length}`} active={tab === 'reviews'} onPress={() => setTab('reviews')} />
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="" right={!isMe ? <IconButton icon="ellipsis-horizontal" label="More options" onPress={more} /> : null} />
      {tab === 'listings' ? (
        <FlatList key={`l${grid.columns}`} data={listings} numColumns={grid.columns} keyExtractor={(i) => i.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingBottom: 80 }}
          columnWrapperStyle={{ gap: grid.gap, marginBottom: space.xl }}
          renderItem={({ item }) => <ListingCard item={item} width={grid.cardWidth} />}
          ListEmptyComponent={<Empty icon="pricetags-outline" title="No listings" body={isMe ? 'Your listings will show here.' : `${first} has nothing for sale right now.`} />} />
      ) : (
        <FlatList key="r" data={reviews} keyExtractor={(r) => r.id} ListHeaderComponent={header}
          contentContainerStyle={{ paddingHorizontal: grid.pad + grid.sidePad, paddingBottom: 80, gap: space.md }}
          renderItem={({ item }) => (
            <Card style={{ padding: space.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Avatar name={item.reviewer.full_name} url={item.reviewer.avatar_url} size={36} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{item.reviewer.full_name}</Text>
                  <Text variant="small" color="textFaint">{timeAgo(item.created_at)}{item.listing ? ` · ${item.listing.title}` : ''}</Text>
                </View>
                <Stars rating={item.rating} />
              </View>
              {item.comment ? <Text style={{ marginTop: space.md }}>{item.comment}</Text> : null}
            </Card>
          )}
          ListEmptyComponent={<Empty icon="star-outline" title="No reviews yet" body="Reviews appear after a deal is marked sold." />} />
      )}
    </SafeAreaView>
  );
}
