import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Empty, IconButton, Loading, Text, tap } from '@/components/ui';
import { chatTime, formatPrice } from '@/lib/catalog';
import { fetchConversation, fetchMessages, type InboxItem } from '@/lib/api';
import { friendlyError, photoUrl, supabase } from '@/lib/supabase';
import { font, radius, space, useColors } from '@/lib/theme';
import { useInbox } from '@/hooks/useInbox';
import { choose, confirm, notify } from '@/lib/dialog';
import { useUserId } from '@/stores/auth';
import type { Message } from '@/types/database';

const QUICK = ['Is this still available?', 'Can we meet on campus today?', 'Would you take a lower price?'];

type Pending = Message & { pending?: boolean; failed?: boolean };

export default function Chat() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useUserId()!;
  const [conv, setConv] = useState<InboxItem | null | undefined>(undefined);
  const [messages, setMessages] = useState<Pending[]>([]);
  const [text, setText] = useState('');
  const [olderDone, setOlderDone] = useState(false);
  const list = useRef<FlatList>(null);

  const markRead = useCallback(() => {
    supabase.rpc('mark_conversation_read', { conv: id }).then(() => useInbox.getState().refresh());
  }, [id]);

  useEffect(() => {
    fetchConversation(id).then(setConv).catch(() => setConv(null));
    fetchMessages(id).then((m) => { setMessages(m); setOlderDone(m.length < 50); }).catch(() => {});
    markRead();
    // New messages arrive live; the database only sends rows this member may read.
    const ch = supabase.channel(`chat-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (p) => {
          const m = p.new as Message;
          setMessages((prev) => prev.some((x) => x.id === m.id) ? prev : [m, ...prev.filter((x) => !(x.pending && x.body === m.body && x.sender_id === m.sender_id))]);
          if (m.sender_id !== me) { tap(); markRead(); }
        })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, me, markRead]);

  const loadOlder = async () => {
    if (olderDone || !messages.length) return;
    const last = messages[messages.length - 1]!;
    const older = await fetchMessages(id, last.created_at).catch(() => []);
    setMessages((prev) => [...prev, ...older]);
    if (older.length < 50) setOlderDone(true);
  };

  const send = async (body = text) => {
    const b = body.trim();
    if (!b) return;
    setText('');
    const temp: Pending = { id: `tmp-${Date.now()}`, conversation_id: id, sender_id: me, body: b, created_at: new Date().toISOString(), pending: true };
    setMessages((prev) => [temp, ...prev]);
    tap();
    const { data, error } = await supabase.from('messages').insert({ conversation_id: id, sender_id: me, body: b }).select('*').single();
    setMessages((prev) => prev.map((m) => (m.id === temp.id ? (error ? { ...m, pending: false, failed: true } : (data as Message)) : m))
      .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id) === i));
    if (error) notify('Message not sent', friendlyError(error));
  };

  const menu = () => {
    if (!conv) return;
    const other = conv.buyer_id === me ? conv.seller : conv.buyer;
    const actions = [
      { label: `View ${other.full_name.split(' ')[0]}'s profile`, run: () => router.push(`/member/${other.id}`) },
      { label: 'Report this conversation', run: () => router.push({ pathname: '/report', params: { member: other.id } }) },
      { label: `Block ${other.full_name.split(' ')[0]}`, destructive: true, run: () => block(other.id, other.full_name) },
    ];
    choose(other.full_name, actions);
  };

  const block = async (memberId: string, name: string) => {
    const yes = await confirm(`Block ${name}?`, 'You won\'t see each other\'s listings or be able to message each other. You can unblock them in Settings.',
      { confirm: 'Block', destructive: true });
    if (!yes) return;
    const { error } = await supabase.from('blocks').insert({ blocker_id: me, blocked_id: memberId });
    if (error) return notify('Couldn\'t block', friendlyError(error));
    useInbox.getState().refresh(); router.back();
  };

  if (conv === undefined) return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}><Loading /></SafeAreaView>;
  if (!conv) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
      <Empty icon="chatbubbles-outline" title="Conversation not found" />
    </SafeAreaView>
  );

  const other = conv.buyer_id === me ? conv.seller : conv.buyer;
  const iAmSeller = conv.seller_id === me;
  const l = conv.listing;
  const img = photoUrl(l?.photos?.[0]);
  const canReview = l?.status === 'sold' && l.sold_to && (l.sold_to === me || (iAmSeller && l.sold_to === other.id));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.head, { borderBottomColor: c.border }]}>
        <IconButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/inbox'))} />
        <Pressable onPress={() => router.push(`/member/${other.id}`)} style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}
          accessibilityRole="button" accessibilityLabel={`${other.full_name}'s profile`}>
          <Avatar name={other.full_name} url={other.avatar_url} size={36} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" numberOfLines={1}>{other.full_name}</Text>
            <Text variant="small" color="textMuted">{other.member_type === 'staff' ? 'Staff' : 'Student'} · verified</Text>
          </View>
        </Pressable>
        <IconButton icon="ellipsis-horizontal" label="More options" onPress={menu} />
      </View>

      {l && (
        <Pressable onPress={() => router.push(`/listing/${l.id}`)} accessibilityRole="button"
          style={[styles.listing, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
          <View style={[styles.thumb, { backgroundColor: c.surfaceAlt }]}>
            {img ? <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Ionicons name="pricetag-outline" size={18} color={c.textFaint} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="smallStrong" numberOfLines={1}>{l.title}</Text>
            <Text variant="small" color="textMuted">{formatPrice(l)}{l.status !== 'active' ? ` · ${l.status === 'sold' ? 'Sold' : 'Reserved'}` : ''}</Text>
          </View>
          {canReview ? (
            <Pressable onPress={() => router.push({ pathname: '/review/[listing]', params: { listing: l.id } })}
              style={[styles.pill, { backgroundColor: c.brand }]} accessibilityRole="button">
              <Text variant="smallStrong" color={c.onBrand}>Leave review</Text>
            </Pressable>
          ) : iAmSeller && l.status !== 'sold' ? (
            <Pressable onPress={() => router.push(`/listing/${l.id}`)} style={[styles.pill, { backgroundColor: c.surfaceAlt }]} accessibilityRole="button">
              <Text variant="smallStrong">Mark sold</Text>
            </Pressable>
          ) : <Ionicons name="chevron-forward" size={18} color={c.textFaint} />}
        </Pressable>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        <FlatList
          ref={list}
          data={messages}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, gap: 6, flexGrow: 1 }}
          onEndReached={loadOlder}
          onEndReachedThreshold={0.3}
          renderItem={({ item, index }) => {
            const mine = item.sender_id === me;
            const next = messages[index - 1];
            const showTime = !next || new Date(next.created_at).getTime() - new Date(item.created_at).getTime() > 10 * 60 * 1000 || next.sender_id !== item.sender_id;
            return (
              <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <View style={[styles.bubble, mine ? { backgroundColor: c.ink, borderBottomRightRadius: 6 } : { backgroundColor: c.surface, borderBottomLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
                  item.pending && { opacity: 0.6 }, item.failed && { borderColor: c.danger, borderWidth: 1 }]}>
                  <Text color={mine ? c.onInk : c.text} selectable>{item.body}</Text>
                </View>
                {showTime && (
                  <Text variant="small" color={item.failed ? 'danger' : 'textFaint'} style={{ marginTop: 3, marginHorizontal: 4, fontSize: 11 }}>
                    {item.failed ? 'Not sent' : item.pending ? 'Sending…' : chatTime(item.created_at)}
                  </Text>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: 'flex-end', transform: [{ scaleY: -1 }] }}>
              <View style={[styles.safety, { backgroundColor: c.brandSoft }]}>
                <Ionicons name="shield-checkmark-outline" size={18} color={c.text} />
                <Text variant="small" style={{ flex: 1, marginLeft: 8 }}>
                  Agree on a busy place on campus to meet. Check the item before you pay, and never send MoMo in advance.
                </Text>
              </View>
            </View>
          }
        />

        {messages.length === 0 && !iAmSeller && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: space.lg, paddingBottom: space.sm }}>
            {QUICK.map((q) => (
              <Pressable key={q} onPress={() => send(q)} accessibilityRole="button"
                style={[styles.quick, { borderColor: c.border, backgroundColor: c.surface }]}>
                <Text variant="small">{q}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={[styles.composer, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, space.sm) }]}>
          <TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={c.textFaint}
            multiline maxLength={2000}
            onKeyPress={(e) => { if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !(e.nativeEvent as { shiftKey?: boolean }).shiftKey) { e.preventDefault?.(); send(); } }}
            style={[styles.input, { backgroundColor: c.surfaceAlt, color: c.text, fontFamily: font.body },
              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]} />
          <Pressable onPress={() => send()} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Send"
            style={[styles.send, { backgroundColor: text.trim() ? c.brand : c.surfaceAlt }]}>
            <Ionicons name="arrow-up" size={22} color={text.trim() ? c.onBrand : c.textFaint} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  listing: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  thumb: { width: 42, height: 42, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  safety: { flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md },
  quick: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontSize: 16 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
