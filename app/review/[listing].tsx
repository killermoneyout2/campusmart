import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Button, Empty, Header, Input, Loading, Screen, Text, tap } from '@/components/ui';
import { fetchListing, type ListingWithSeller } from '@/lib/api';
import { notify } from '@/lib/dialog';
import { friendlyError, supabase } from '@/lib/supabase';
import { space, useColors } from '@/lib/theme';
import { useUserId } from '@/stores/auth';

const LABELS = ['', 'Bad', 'Not great', 'OK', 'Good', 'Excellent'];

export default function ReviewScreen() {
  const c = useColors();
  const me = useUserId()!;
  const { listing } = useLocalSearchParams<{ listing: string }>();
  const [l, setL] = useState<ListingWithSeller | null | undefined>(undefined);
  const [other, setOther] = useState<{ id: string; full_name: string; avatar_url: string | null } | null>(null);
  const [already, setAlready] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const row = await fetchListing(listing).catch(() => null);
      setL(row);
      if (!row || !row.sold_to) return;
      const otherId = row.seller_id === me ? row.sold_to : row.seller_id;
      const { data } = await supabase.from('profiles').select('id, full_name, avatar_url').eq('id', otherId).maybeSingle();
      setOther(data as never);
      const { count } = await supabase.from('reviews').select('id', { count: 'exact', head: true })
        .eq('listing_id', listing).eq('reviewer_id', me);
      setAlready((count ?? 0) > 0);
    })();
  }, [listing, me]);

  const submit = async () => {
    if (!other || !rating) return;
    setBusy(true);
    const { error } = await supabase.from('reviews').insert({
      listing_id: listing, reviewer_id: me, reviewee_id: other.id, rating, comment: comment.trim() || null,
    });
    setBusy(false);
    if (error) return notify('Couldn\'t post review', friendlyError(error));
    tap('success'); router.back();
  };

  if (l === undefined) return <Screen><Loading /></Screen>;
  if (!l || !l.sold_to || (l.seller_id !== me && l.sold_to !== me)) return (
    <Screen><Header title="Review" /><Empty icon="star-outline" title="Nothing to review" body="Reviews open once a seller marks the deal as sold to you." /></Screen>
  );
  if (already) return (
    <Screen><Header title="Review" /><Empty icon="checkmark-circle-outline" title="You've already reviewed this deal" action="Done" onAction={() => router.back()} /></Screen>
  );
  if (!other) return <Screen><Loading /></Screen>;

  const first = other.full_name.split(' ')[0];
  return (
    <Screen scroll keyboard>
      <Header title="Leave a review" />
      <View style={{ alignItems: 'center', marginTop: space.lg }}>
        <Avatar name={other.full_name} url={other.avatar_url} size={72} />
        <Text variant="title" style={{ marginTop: space.md, textAlign: 'center' }}>How was the deal with {first}?</Text>
        <Text color="textMuted" style={{ marginTop: 4, textAlign: 'center' }}>{l.title}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: space.xl }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => { tap(); setRating(n); }} hitSlop={4} accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
              <Ionicons name={rating >= n ? 'star' : 'star-outline'} size={40} color={c.brand} />
            </Pressable>
          ))}
        </View>
        <Text variant="bodyStrong" style={{ marginTop: space.sm, minHeight: 22 }}>{LABELS[rating]}</Text>
      </View>
      <View style={{ marginTop: space.xl }}>
        <Input label="Tell others about it (optional)" value={comment} onChangeText={setComment} multiline maxLength={500}
          placeholder={`Was ${first} on time? Was the item as described?`} hint="Your review is public on their profile." />
      </View>
      <Button title="Post review" onPress={submit} loading={busy} disabled={!rating} />
    </Screen>
  );
}
