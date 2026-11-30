import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Chip, Empty, Header, Loading, Tag, Text } from '@/components/ui';
import { CATEGORIES, REPORT_REASONS, timeAgo } from '@/lib/catalog';
import { confirm, notify } from '@/lib/dialog';
import { friendlyError, supabase } from '@/lib/supabase';
import { font, radius, space, useColors } from '@/lib/theme';
import { useAuth } from '@/stores/auth';
import type { AdminStats, Profile, Report } from '@/types/database';

type ReportRow = Report & {
  reporter: { full_name: string } | null;
  member: { id: string; full_name: string; is_banned: boolean } | null;
  listing: { id: string; title: string; status: string } | null;
};

// Moderation for school staff: campus figures, the reports queue and members.
export default function Admin() {
  const c = useColors();
  const profile = useAuth((s) => s.profile);
  const [tab, setTab] = useState<'overview' | 'reports' | 'members'>('overview');

  if (!profile?.is_admin) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Moderation" /><Empty icon="lock-closed-outline" title="Moderators only" />
    </SafeAreaView>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Moderation" />
      <View style={{ flexDirection: 'row', paddingHorizontal: space.lg, marginBottom: space.md, width: '100%', maxWidth: 960, alignSelf: 'center' }}>
        <Chip label="Overview" active={tab === 'overview'} onPress={() => setTab('overview')} />
        <Chip label="Reports" active={tab === 'reports'} onPress={() => setTab('reports')} />
        <Chip label="Members" active={tab === 'members'} onPress={() => setTab('members')} />
      </View>
      {tab === 'overview' ? <Overview /> : tab === 'reports' ? <Reports /> : <Members />}
    </SafeAreaView>
  );
}

function Overview() {
  const c = useColors();
  const [s, setS] = useState<AdminStats | null>(null);
  useFocusEffect(useCallback(() => { supabase.rpc('admin_stats').then(({ data }) => setS(data as AdminStats)); }, []));
  if (!s) return <Loading />;
  const tiles = [
    { label: 'Members', value: s.members, sub: `${s.students} students · ${s.staff} staff`, icon: 'people-outline' as const },
    { label: 'New this week', value: s.new_members_7d, sub: 'members joined', icon: 'person-add-outline' as const },
    { label: 'Live listings', value: s.active_listings, sub: `${s.listings_7d} posted this week`, icon: 'pricetags-outline' as const },
    { label: 'Deals done', value: s.deals, sub: `GH₵${Number(s.deals_value).toLocaleString('en-GH')} in value`, icon: 'checkmark-done-outline' as const },
    { label: 'Conversations', value: s.conversations, sub: `${s.messages_7d} messages this week`, icon: 'chatbubbles-outline' as const },
    { label: 'Open reports', value: s.open_reports, sub: `${s.banned} accounts suspended`, icon: 'flag-outline' as const },
  ];
  const max = Math.max(1, ...Object.values(s.by_category).map(Number));
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80, width: '100%', maxWidth: 960, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {tiles.map((t) => (
          <Card key={t.label} style={{ padding: space.lg, flexGrow: 1, flexBasis: 200 }}>
            <Ionicons name={t.icon} size={20} color={c.textMuted} />
            <Text style={{ fontFamily: font.display, fontSize: 30, marginTop: 6 }}>{t.value.toLocaleString('en-GH')}</Text>
            <Text variant="bodyStrong">{t.label}</Text>
            <Text variant="small" color="textMuted">{t.sub}</Text>
          </Card>
        ))}
      </View>
      <Text variant="heading" style={{ marginTop: space.xxl, marginBottom: space.md }}>Live listings by category</Text>
      <Card style={{ padding: space.lg, gap: space.md }}>
        {CATEGORIES.map((cat) => {
          const n = Number(s.by_category[cat.key] ?? 0);
          return (
            <View key={cat.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Text variant="small" style={{ width: 140 }} numberOfLines={1}>{cat.label}</Text>
              <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
                <View style={{ width: `${(n / max) * 100}%`, height: '100%', backgroundColor: cat.tint, borderRadius: 5 }} />
              </View>
              <Text variant="smallStrong" style={{ width: 32, textAlign: 'right' }}>{n}</Text>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

function Reports() {
  const c = useColors();
  const [status, setStatus] = useState<'open' | 'resolved' | 'dismissed'>('open');
  const [rows, setRows] = useState<ReportRow[] | null>(null);

  const load = useCallback(() => {
    setRows(null);
    supabase.from('reports').select(`*, reporter:profiles!reports_reporter_id_fkey(full_name),
      member:profiles!reports_member_id_fkey(id, full_name, is_banned), listing:listings(id, title, status)`)
      .eq('status', status).order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => setRows((data as unknown as ReportRow[]) ?? []));
  }, [status]);
  useEffect(load, [load]);

  const act = async (fn: () => PromiseLike<{ error: unknown }>, done?: string) => {
    const { error } = await fn();
    if (error) return notify('Couldn\'t do that', friendlyError(error));
    if (done) notify(done);
    load();
  };

  return (
    <FlatList data={rows ?? []} keyExtractor={(r) => r.id}
      contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md, paddingBottom: 80, width: '100%', maxWidth: 960, alignSelf: 'center' }}
      ListHeaderComponent={
        <View style={{ flexDirection: 'row', marginBottom: space.sm }}>
          {(['open', 'resolved', 'dismissed'] as const).map((s) => <Chip key={s} label={s[0]!.toUpperCase() + s.slice(1)} active={status === s} onPress={() => setStatus(s)} />)}
        </View>
      }
      ListEmptyComponent={rows === null ? <Loading /> : <Empty icon="shield-checkmark-outline" title={status === 'open' ? 'No open reports' : 'Nothing here'} />}
      renderItem={({ item: r }) => (
        <Card style={{ padding: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Tag label={r.target_type.toUpperCase()} tone="brand" />
            <Tag label={REPORT_REASONS.find((x) => x.key === r.reason)?.label ?? r.reason} tone="danger" />
            <Text variant="small" color="textFaint">{timeAgo(r.created_at)} · by {r.reporter?.full_name ?? 'a deleted member'}</Text>
          </View>
          {r.listing && (
            <Pressable onPress={() => router.push(`/listing/${r.listing!.id}`)} style={{ marginTop: space.md }}>
              <Text variant="bodyStrong" style={{ textDecorationLine: 'underline' }}>{r.listing.title}</Text>
              <Text variant="small" color="textMuted">Listing is {r.listing.status}</Text>
            </Pressable>
          )}
          {r.message_snapshot && (
            <View style={[styles.quote, { backgroundColor: c.surfaceAlt, borderLeftColor: c.danger }]}>
              <Text variant="small" color="textMuted">Reported message</Text>
              <Text style={{ marginTop: 4 }}>{r.message_snapshot}</Text>
            </View>
          )}
          {r.member && (
            <Pressable onPress={() => router.push(`/member/${r.member!.id}`)} style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="person-outline" size={14} color={c.textMuted} />
              <Text variant="small">Member: <Text variant="smallStrong">{r.member.full_name}</Text>{r.member.is_banned ? ' (suspended)' : ''}</Text>
            </Pressable>
          )}
          {r.details && <Text variant="small" color="textMuted" style={{ marginTop: space.sm }}>"{r.details}"</Text>}
          {r.resolution_note && <Text variant="small" color="success" style={{ marginTop: space.sm }}>Outcome: {r.resolution_note}</Text>}

          {r.status === 'open' && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg }}>
              {r.listing && r.listing.status !== 'hidden' && (
                <Button title="Hide listing" size="md" variant="dark" onPress={async () => {
                  if (!(await confirm('Hide this listing?', 'The seller will be notified.', { confirm: 'Hide' }))) return;
                  await act(() => supabase.rpc('admin_set_listing_hidden', { p_listing: r.listing!.id, p_hidden: true, p_reason: REPORT_REASONS.find((x) => x.key === r.reason)?.label }));
                  await act(() => supabase.rpc('admin_resolve_report', { p_report: r.id, p_status: 'resolved', p_note: 'Listing removed' }));
                }} />
              )}
              {r.member && !r.member.is_banned && (
                <Button title="Suspend member" size="md" variant="danger" onPress={async () => {
                  if (!(await confirm(`Suspend ${r.member!.full_name}?`, 'They\'ll see a suspension notice, can\'t post or message, and their listings will be hidden.', { confirm: 'Suspend', destructive: true }))) return;
                  await act(() => supabase.rpc('admin_set_banned', { p_member: r.member!.id, p_banned: true, p_reason: REPORT_REASONS.find((x) => x.key === r.reason)?.label }));
                  await act(() => supabase.rpc('admin_resolve_report', { p_report: r.id, p_status: 'resolved', p_note: 'Member suspended' }));
                }} />
              )}
              <Button title="No action needed" size="md" variant="secondary"
                onPress={() => act(() => supabase.rpc('admin_resolve_report', { p_report: r.id, p_status: 'dismissed', p_note: null }))} />
            </View>
          )}
        </Card>
      )} />
  );
}

function Members() {
  const c = useColors();
  const me = useAuth((s) => s.profile?.id);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Profile[] | null>(null);

  const load = useCallback(() => {
    let req = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(50);
    if (q.trim()) req = req.ilike('full_name', `%${q.trim()}%`);
    req.then(({ data }) => setRows((data as Profile[]) ?? []));
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const toggleBan = async (p: Profile) => {
    if (!(await confirm(p.is_banned ? `Restore ${p.full_name}?` : `Suspend ${p.full_name}?`,
      p.is_banned ? 'They will be able to post and message again. Their hidden listings stay hidden.' : 'Their listings will be hidden and they won\'t be able to post or message.',
      { confirm: p.is_banned ? 'Restore' : 'Suspend', destructive: !p.is_banned }))) return;
    const { error } = await supabase.rpc('admin_set_banned', { p_member: p.id, p_banned: !p.is_banned, p_reason: 'Moderator decision' });
    if (error) return notify('Couldn\'t update', friendlyError(error));
    load();
  };

  const toggleAdmin = async (p: Profile) => {
    if (!(await confirm(p.is_admin ? `Remove ${p.full_name} as moderator?` : `Make ${p.full_name} a moderator?`,
      p.is_admin ? 'They will lose access to this dashboard.' : 'They will see all reports and can hide listings and suspend members.',
      { confirm: 'Confirm' }))) return;
    const { error } = await supabase.rpc('admin_set_admin', { p_member: p.id, p_admin: !p.is_admin });
    if (error) return notify('Couldn\'t update', friendlyError(error));
    load();
  };

  return (
    <FlatList data={rows ?? []} keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.sm, paddingBottom: 80, width: '100%', maxWidth: 960, alignSelf: 'center' }}
      ListHeaderComponent={
        <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="search" size={18} color={c.textFaint} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search members by name" placeholderTextColor={c.textFaint}
            style={{ flex: 1, marginLeft: 8, color: c.text, fontFamily: font.body, fontSize: 15 }} />
        </View>
      }
      ListEmptyComponent={rows === null ? <Loading /> : <Empty icon="people-outline" title="No members found" />}
      renderItem={({ item: p }) => (
        <Card style={{ padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
          <Pressable onPress={() => router.push(`/member/${p.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1, minWidth: 200 }}>
            <Avatar name={p.full_name} url={p.avatar_url} size={40} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{p.full_name}</Text>
              <Text variant="small" color="textMuted">{p.member_type} · joined {timeAgo(p.created_at)}</Text>
            </View>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {p.is_admin && <Tag label="MODERATOR" tone="brand" />}
            {p.is_banned && <Tag label="SUSPENDED" tone="danger" />}
          </View>
          {p.id !== me && (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title={p.is_admin ? 'Remove mod' : 'Make mod'} size="md" variant="secondary" onPress={() => toggleAdmin(p)} />
              <Button title={p.is_banned ? 'Restore' : 'Suspend'} size="md" variant={p.is_banned ? 'secondary' : 'danger'} onPress={() => toggleBan(p)} />
            </View>
          )}
        </Card>
      )} />
  );
}

const styles = StyleSheet.create({
  quote: { marginTop: space.md, padding: space.md, borderRadius: radius.sm, borderLeftWidth: 3 },
  search: { flexDirection: 'row', alignItems: 'center', height: 46, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, marginBottom: space.md },
});
