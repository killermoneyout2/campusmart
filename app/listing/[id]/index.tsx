import { useCallback, useEffect, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Empty, IconButton, Loading, Stars, Tag, Text, tap } from '@/components/ui';
import { categoryOf, conditionLabel, formatPrice, priceTypeLabel, timeAgo } from '@/lib/catalog';
import { fetchListing, fetchProfile, startConversation, type ListingWithSeller } from '@/lib/api';
import { friendlyError, photoUrl, supabase } from '@/lib/supabase';
import { removePhotos } from '@/lib/photos';
import { confirm, notify } from '@/lib/dialog';
import { radius, space, useColors } from '@/lib/theme';
import { useSavedStore } from '@/hooks/useSaved';
import { useRecent } from '@/hooks/useRecent';
import { useUserId } from '@/stores/auth';
import type { ProfileStats } from '@/types/database';

const SITE = 'https://market.passify.site';

export default function ListingScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id, posted } = useLocalSearchParams<{ id: string; posted?: string }>();
  const me = useUserId();
  const saved = useSavedStore((s) => s.ids.has(id));
  const toggleSaved = useSavedStore((s) => s.toggle);
  const addRecent = useRecent((s) => s.add);

  const [l, setL] = useState<ListingWithSeller | null | undefined>(undefined);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [soldSheet, setSoldSheet] = useState(false);

  const load = useCallback(async () => {
    try {
      const row = await fetchListing(id);
      setL(row);
      if (row) fetchProfile(row.seller_id).then((p) => setStats(p?.stats ?? null)).catch(() => {});
    } catch { setL(null); }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    supabase.rpc('record_listing_view', { p_listing: id }).then(() => {});
    addRecent(id);
  }, [id, addRecent]);

  if (l === undefined) return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}><Loading /></SafeAreaView>;
  if (!l) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: space.sm }}><IconButton icon="chevron-back" label="Back" onPress={() => router.back()} /></View>
      <Empty icon="eye-off-outline" title="This listing isn't available" body="It may have been removed or sold." />
    </SafeAreaView>
  );

  const mine = l.seller_id === me;
  const cat = categoryOf(l.category);
  const galleryW = Math.min(width, 720);
  const photos = l.photos.map((p) => photoUrl(p)!);

  const message = async () => {
    setBusy(true);
    try { const conv = await startConversation(l.id); router.push(`/chat/${conv}`); }
    catch (e) { notify('Can\'t message', friendlyError(e)); }
    setBusy(false);
  };

  const share = () => {
    const url = `${SITE}/listing/${l.id}`;
    const text = `${l.title} · ${formatPrice(l)} on Passify Market`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      const nav = navigator as Navigator & { share?: (d: object) => Promise<void> };
      if (nav.share) nav.share({ title: text, url }).catch(() => {});
      else { navigator.clipboard?.writeText(url); notify('Link copied', url); }
      return;
    }
    Share.share({ message: `${text}\n${url}`, url });
  };

  const setStatus = async (status: 'active' | 'reserved') => {
    const { error } = await supabase.from('listings').update({ status }).eq('id', l.id);
    if (error) return notify('Couldn\'t update', friendlyError(error));
    tap('success'); load();
  };

  const bump = async () => {
    const { error } = await supabase.rpc('bump_listing', { p_listing: l.id });
    if (error) return notify('Not yet', friendlyError(error));
    tap('success'); notify('Bumped', 'Your listing is back at the top of the feed.'); load();
  };

  const remove = () => {
    confirm('Delete this listing?', 'This can\'t be undone. Chats about it will be removed too.', { confirm: 'Delete', destructive: true })
      .then(async (yes) => {
        if (!yes) return;
        const { error } = await supabase.from('listings').delete().eq('id', l.id);
        if (error) return notify('Couldn\'t delete', friendlyError(error));
        removePhotos(l.photos).catch(() => {});
        router.back();
      });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <View style={{ width: galleryW, alignSelf: 'center' }}>
          {photos.length ? (
            <View>
              <FlatList data={photos} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
                keyExtractor={(u) => u}
                onScroll={(e) => setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / galleryW))} scrollEventThrottle={32}
                renderItem={({ item }) => (
                  <Pressable onPress={() => setViewer(true)} accessibilityLabel="Open photo">
                    <Image source={item} style={{ width: galleryW, height: galleryW * 0.9, backgroundColor: c.surfaceAlt }}
                      contentFit="cover" transition={200} />
                  </Pressable>
                )} />
              {photos.length > 1 && (
                <View style={styles.dots}>
                  {photos.map((u, i) => <View key={u} style={[styles.dot, { backgroundColor: i === photoIndex ? '#fff' : 'rgba(255,255,255,0.5)' }]} />)}
                </View>
              )}
            </View>
          ) : (
            <View style={{ width: galleryW, height: galleryW * 0.55, backgroundColor: cat.tint + '1F', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={l.kind === 'wanted' ? 'search' : cat.icon} size={64} color={cat.tint} />
            </View>
          )}
        </View>

        <View style={{ padding: space.lg, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {posted && mine && (
            <View style={[styles.banner, { backgroundColor: c.successSoft }]}>
              <Ionicons name="checkmark-circle" size={20} color={c.success} />
              <Text variant="smallStrong" color="success" style={{ flex: 1, marginLeft: 8 }}>
                Your listing is live. Share it in your class group to sell faster.
              </Text>
            </View>
          )}
          {l.status === 'hidden' && (
            <View style={[styles.banner, { backgroundColor: c.dangerSoft }]}>
              <Ionicons name="eye-off-outline" size={20} color={c.danger} />
              <Text variant="smallStrong" color="danger" style={{ flex: 1, marginLeft: 8 }}>
                Hidden by a moderator{l.hidden_reason ? `: ${l.hidden_reason}` : ''}. Only you can see it.
              </Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {l.kind === 'wanted' && <Tag label="WANTED" tone="brand" />}
            {l.status === 'reserved' && <Tag label="RESERVED" />}
            {l.status === 'sold' && <Tag label="SOLD" tone="success" />}
            <Tag label={cat.label.toUpperCase()} />
          </View>
          <Text variant="title" style={{ marginTop: space.md }}>{l.title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: space.sm }}>
            <Text variant="title" style={{ fontSize: 26 }}>{formatPrice(l)}</Text>
            {l.price_type === 'negotiable' && l.kind === 'offer' && <Text variant="small" color="textMuted">{priceTypeLabel(l.price_type)}</Text>}
          </View>

          <View style={[styles.facts, { borderColor: c.border }]}>
            {conditionLabel(l.condition) && <Fact icon="sparkles-outline" label="Condition" value={conditionLabel(l.condition)!} />}
            <Fact icon="time-outline" label="Posted" value={timeAgo(l.created_at)} />
            {mine && <Fact icon="eye-outline" label="Views" value={String(l.view_count)} />}
          </View>

          {l.description ? (
            <>
              <Text variant="heading" style={{ marginTop: space.xl }}>Description</Text>
              <Text style={{ marginTop: space.sm }} selectable>{l.description}</Text>
            </>
          ) : null}

          <Text variant="heading" style={{ marginTop: space.xl, marginBottom: space.md }}>{l.kind === 'wanted' ? 'Posted by' : 'Seller'}</Text>
          <Card onPress={() => router.push(`/member/${l.seller_id}`)} style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar name={l.seller.full_name} url={l.seller.avatar_url} size={52} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{l.seller.full_name}</Text>
                <Ionicons name="checkmark-circle" size={16} color={c.success} accessibilityLabel="Verified school account" />
              </View>
              <Text variant="small" color="textMuted">{l.seller.member_type === 'staff' ? 'Staff' : 'Student'} · Lancaster University Ghana</Text>
              {stats && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  {stats.rating != null ? <><Stars rating={Number(stats.rating)} size={13} /><Text variant="small" color="textMuted">{stats.rating} ({stats.review_count})</Text></>
                    : <Text variant="small" color="textFaint">No reviews yet</Text>}
                  <Text variant="small" color="textFaint">· {stats.deals} {stats.deals === 1 ? 'deal' : 'deals'}</Text>
                </View>
              )}
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
          </Card>

          {!mine && (
            <Card style={{ padding: space.lg, marginTop: space.lg, backgroundColor: c.brandSoft, borderColor: c.brandSoft }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="shield-checkmark-outline" size={18} color={c.text} />
                <Text variant="bodyStrong">Stay safe</Text>
              </View>
              <Text variant="small" style={{ marginTop: 6 }}>
                Meet in a busy place on campus, check the item before paying, and never pay or send MoMo in advance.
              </Text>
              <Pressable onPress={() => router.push('/safety')} hitSlop={6} style={{ marginTop: 8 }}>
                <Text variant="smallStrong" style={{ textDecorationLine: 'underline' }}>Read the safety tips</Text>
              </Pressable>
            </Card>
          )}

          {mine && l.status !== 'hidden' && (
            <View style={{ marginTop: space.xl, gap: space.sm }}>
              <Text variant="heading" style={{ marginBottom: space.xs }}>Manage</Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button title="Edit" icon="create-outline" variant="secondary" style={{ flex: 1 }} size="md"
                  onPress={() => router.push(`/listing/${l.id}/edit`)} />
                <Button title="Bump" icon="arrow-up-circle-outline" variant="secondary" style={{ flex: 1 }} size="md" onPress={bump}
                  disabled={l.status === 'sold'} />
              </View>
              {l.status !== 'sold' && (
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button title={l.status === 'reserved' ? 'Unreserve' : 'Reserve'} icon="bookmark-outline" variant="secondary"
                    style={{ flex: 1 }} size="md" onPress={() => setStatus(l.status === 'reserved' ? 'active' : 'reserved')} />
                  <Button title="Mark as sold" icon="checkmark-done-outline" variant="dark" style={{ flex: 1 }} size="md"
                    onPress={() => setSoldSheet(true)} />
                </View>
              )}
              {l.status === 'sold' && (
                <Button title="Put back on sale" icon="refresh-outline" variant="secondary" size="md" onPress={() => setStatus('active')} />
              )}
              <Button title="Delete listing" icon="trash-outline" variant="danger" size="md" onPress={remove} />
            </View>
          )}
          {mine && l.status === 'hidden' && (
            <Button title="Delete listing" icon="trash-outline" variant="danger" size="md" onPress={remove} style={{ marginTop: space.xl }} />
          )}

          {!mine && (
            <Pressable onPress={() => router.push({ pathname: '/report', params: { listing: l.id } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xl, alignSelf: 'center' }} hitSlop={8}>
              <Ionicons name="flag-outline" size={15} color={c.textMuted} />
              <Text variant="smallStrong" color="textMuted">Report this listing</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {/* Floating top bar */}
      <View style={[styles.topBar, { top: insets.top + 6 }]}>
        <IconButton icon="chevron-back" label="Back" filled onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="share-outline" label="Share" filled onPress={share} />
          {!mine && <IconButton icon={saved ? 'heart' : 'heart-outline'} label={saved ? 'Remove from saved' : 'Save'} filled
            color={saved ? c.danger : undefined} onPress={() => me && toggleSaved(me, l.id)} />}
        </View>
      </View>

      {/* Buyer action bar */}
      {!mine && l.status !== 'sold' && (
        <View style={[styles.bottom, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text variant="price" numberOfLines={1}>{formatPrice(l)}</Text>
              <Text variant="small" color="textMuted" numberOfLines={1}>{l.status === 'reserved' ? 'Reserved, ask if it falls through' : `Chat with ${l.seller.full_name.split(' ')[0]} in the app`}</Text>
            </View>
            <Button title={l.kind === 'wanted' ? 'I have this' : 'Message seller'} icon="chatbubble-ellipses-outline"
              onPress={message} loading={busy} style={{ flex: 1.3 }} />
          </View>
        </View>
      )}

      <PhotoViewer visible={viewer} photos={photos} start={photoIndex} onClose={() => setViewer(false)} />
      <SoldSheet visible={soldSheet} listingId={l.id} onClose={() => setSoldSheet(false)}
        onDone={(buyer) => { setSoldSheet(false); load(); if (buyer) router.push({ pathname: '/review/[listing]', params: { listing: l.id } }); }} />
    </View>
  );
}

function Fact({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={18} color={c.textMuted} />
      <Text variant="small" color="textMuted" style={{ marginTop: 4 }}>{label}</Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}

function PhotoViewer({ visible, photos, start, onClose }: { visible: boolean; photos: string[]; start: number; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} transparent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <FlatList data={photos} horizontal pagingEnabled initialScrollIndex={start} keyExtractor={(u) => u}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          renderItem={({ item }) => <Image source={item} style={{ width, height }} contentFit="contain" />} />
        <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10}
          style={{ position: 'absolute', top: insets.top + 10, right: 16, width: 40, height: 40, borderRadius: 20,
            backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={24} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

function SoldSheet({ visible, listingId, onClose, onDone }: {
  visible: boolean; listingId: string; onClose: () => void; onDone: (buyer: string | null) => void;
}) {
  const c = useColors();
  const [buyers, setBuyers] = useState<{ id: string; full_name: string; avatar_url: string | null }[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setBuyers(null);
    supabase.rpc('listing_buyers', { p_listing: listingId }).then(({ data }) => setBuyers((data as never) ?? []));
  }, [visible, listingId]);

  const mark = async (buyer: string | null) => {
    setBusy(buyer ?? 'none');
    const { error } = await supabase.from('listings').update({ status: 'sold', sold_to: buyer }).eq('id', listingId);
    setBusy(null);
    if (error) return notify('Couldn\'t update', friendlyError(error));
    tap('success'); onDone(buyer);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bg }]}>
        <Text variant="title">Who bought it?</Text>
        <Text color="textMuted" style={{ marginTop: 4, marginBottom: space.lg }}>
          Choosing the buyer lets you both leave a review, which builds trust on Passify Market.
        </Text>
        {buyers === null ? <Loading /> : (
          <View style={{ gap: space.sm }}>
            {buyers.map((b) => (
              <Card key={b.id} onPress={() => mark(b.id)} style={{ padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Avatar name={b.full_name} url={b.avatar_url} size={40} />
                <Text variant="bodyStrong" style={{ flex: 1 }}>{b.full_name}</Text>
                {busy === b.id ? <Loading /> : <Ionicons name="chevron-forward" size={18} color={c.textFaint} />}
              </Card>
            ))}
            {buyers.length === 0 && <Text variant="small" color="textMuted">Nobody has messaged you about this listing yet.</Text>}
            <Button title="Sold outside Passify Market" variant="secondary" loading={busy === 'none'} onPress={() => mark(null)} style={{ marginTop: space.sm }} />
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dots: { position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  banner: { flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md, marginBottom: space.lg },
  facts: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.lg, marginTop: space.lg, gap: space.md },
  topBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.xl, paddingBottom: 40, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    maxHeight: '80%', width: '100%', maxWidth: 640, marginHorizontal: 'auto' },
});
