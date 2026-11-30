import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Chip, Empty, Skeleton, Text, tap } from '@/components/ui';
import { chatTime } from '@/lib/catalog';
import { isUnread, type InboxItem } from '@/lib/api';
import { photoUrl } from '@/lib/supabase';
import { space, useColors } from '@/lib/theme';
import { useInbox } from '@/hooks/useInbox';
import { useGrid } from '@/hooks/useGrid';
import { useUserId } from '@/stores/auth';

export default function Inbox() {
  const c = useColors();
  const me = useUserId()!;
  const grid = useGrid();
  const { items, loaded, refresh } = useInbox();
  const [tab, setTab] = useState<'all' | 'buying' | 'selling'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const shown = items.filter((i) => tab === 'all' || (tab === 'buying' ? i.buyer_id === me : i.seller_id === me));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: grid.pad + grid.sidePad, paddingTop: space.md }}>
        <Text variant="title">Inbox</Text>
        <View style={{ flexDirection: 'row', marginTop: space.md, marginBottom: space.sm }}>
          <Chip label="All" active={tab === 'all'} onPress={() => setTab('all')} />
          <Chip label="Buying" active={tab === 'buying'} onPress={() => setTab('buying')} />
          <Chip label="Selling" active={tab === 'selling'} onPress={() => setTab('selling')} />
        </View>
      </View>
      <FlatList
        data={loaded ? shown : []}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingHorizontal: grid.sidePad, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.brand}
          onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />}
        renderItem={({ item }) => <Thread item={item} me={me} />}
        ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 92 }} />}
        ListEmptyComponent={!loaded ? (
          <View style={{ padding: space.lg, gap: space.lg }}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                <Skeleton width={56} height={56} radius={14} />
                <View style={{ flex: 1, gap: 8 }}><Skeleton height={14} width="60%" /><Skeleton height={12} width="85%" /></View>
              </View>
            ))}
          </View>
        ) : (
          <Empty icon="chatbubbles-outline" title="No messages yet"
            body={tab === 'selling' ? 'When someone messages you about your listing, it shows up here.'
              : 'Find something you like and tap "Message seller".'}
            action="Browse listings" onAction={() => router.push('/')} />
        )}
      />
    </SafeAreaView>
  );
}

function Thread({ item, me }: { item: InboxItem; me: string }) {
  const c = useColors();
  const other = item.buyer_id === me ? item.seller : item.buyer;
  const unread = isUnread(item, me);
  const img = photoUrl(item.listing?.photos?.[0]);
  const youSent = item.last_sender_id === me;

  return (
    <Pressable onPress={() => { tap(); router.push(`/chat/${item.id}`); }} accessibilityRole="button"
      accessibilityLabel={`Chat with ${other.full_name} about ${item.listing?.title}${unread ? ', unread' : ''}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceAlt }]}>
      <View>
        <View style={[styles.thumb, { backgroundColor: c.surfaceAlt }]}>
          {img ? <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" />
            : <Ionicons name="pricetag-outline" size={22} color={c.textFaint} />}
        </View>
        <View style={[styles.avatar, { borderColor: c.bg }]}><Avatar name={other.full_name} url={other.avatar_url} size={26} /></View>
      </View>
      <View style={{ flex: 1, marginLeft: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant={unread ? 'bodyStrong' : 'body'} numberOfLines={1} style={{ flex: 1 }}>{other.full_name}</Text>
          <Text variant="small" color={unread ? 'text' : 'textFaint'}>{item.last_message_at ? chatTime(item.last_message_at) : ''}</Text>
        </View>
        <Text variant="small" color="textMuted" numberOfLines={1}>
          {item.listing?.status === 'sold' ? 'Sold · ' : ''}{item.listing?.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <Text variant={unread ? 'smallStrong' : 'small'} color={unread ? 'text' : 'textFaint'} numberOfLines={1} style={{ flex: 1 }}>
            {youSent ? 'You: ' : ''}{item.last_message_preview}
          </Text>
          {unread && <View style={[styles.dot, { backgroundColor: c.brand }]} />}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  thumb: { width: 60, height: 60, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  avatar: { position: 'absolute', right: -6, bottom: -6, borderWidth: 2, borderRadius: 16 },
  dot: { width: 10, height: 10, borderRadius: 5, marginLeft: 8 },
});
