import { useCallback, useState } from 'react';
import { Linking, Switch, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Avatar, Button, Card, Chip, Header, Row, Screen, Text } from '@/components/ui';
import { SUPPORT_EMAIL } from '@/lib/catalog';
import { confirm, notify } from '@/lib/dialog';
import { friendlyError, supabase } from '@/lib/supabase';
import { space, useColors, useThemeStore, type ThemePref } from '@/lib/theme';
import { useAuth } from '@/stores/auth';

type Blocked = { blocked_id: string; profile: { full_name: string; avatar_url: string | null } | null };

export default function Settings() {
  const c = useColors();
  const profile = useAuth((s) => s.profile)!;
  const refresh = useAuth((s) => s.refreshProfile);
  const signOut = useAuth((s) => s.signOut);
  const pref = useThemeStore((s) => s.pref);
  const setPref = useThemeStore((s) => s.setPref);
  const [blocked, setBlocked] = useState<Blocked[]>([]);
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(useCallback(() => {
    supabase.from('blocks').select('blocked_id, profile:profiles!blocks_blocked_id_fkey(full_name, avatar_url)')
      .then(({ data }) => setBlocked((data as unknown as Blocked[]) ?? []));
  }, []));

  const toggle = async (key: 'notify_messages' | 'notify_saves' | 'notify_price_drops', value: boolean) => {
    const { error } = await supabase.from('profiles').update({ [key]: value }).eq('id', profile.id);
    if (error) return notify('Couldn\'t save', friendlyError(error));
    refresh();
  };

  const unblock = async (id: string) => {
    await supabase.from('blocks').delete().eq('blocker_id', profile.id).eq('blocked_id', id);
    setBlocked(blocked.filter((b) => b.blocked_id !== id));
  };

  const deleteAccount = async () => {
    const ok = await confirm('Delete your account?',
      'Your profile, listings, chats and reviews will be permanently deleted. This can\'t be undone.',
      { confirm: 'Delete my account', destructive: true });
    if (!ok) return;
    setDeleting(true);
    const { error } = await supabase.rpc('delete_my_account');
    setDeleting(false);
    if (error) return notify('Couldn\'t delete', friendlyError(error));
    await signOut();
  };

  const themes: { key: ThemePref; label: string }[] = [
    { key: 'system', label: 'Match phone' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' },
  ];

  return (
    <Screen scroll>
      <Header title="Settings" />

      <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.md, marginBottom: space.sm }}>APPEARANCE</Text>
      <View style={{ flexDirection: 'row' }}>
        {themes.map((t) => <Chip key={t.key} label={t.label} active={pref === t.key} onPress={() => setPref(t.key)} />)}
      </View>

      <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.xl, marginBottom: space.sm }}>NOTIFICATIONS</Text>
      <Card>
        <Toggle label="New messages" value={profile.notify_messages} onChange={(v) => toggle('notify_messages', v)} />
        <Toggle label="Someone saves my listing" value={profile.notify_saves} onChange={(v) => toggle('notify_saves', v)} />
        <Toggle label="Price drops on saved items" value={profile.notify_price_drops} onChange={(v) => toggle('notify_price_drops', v)} last />
      </Card>

      <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.xl, marginBottom: space.sm }}>BLOCKED MEMBERS</Text>
      <Card style={{ padding: blocked.length ? 0 : space.lg }}>
        {blocked.length === 0 ? <Text variant="small" color="textMuted">You haven't blocked anyone.</Text> : blocked.map((b, i) => (
          <View key={b.blocked_id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md,
            borderBottomWidth: i < blocked.length - 1 ? 1 : 0, borderBottomColor: c.border }}>
            <Avatar name={b.profile?.full_name ?? '?'} url={b.profile?.avatar_url} size={34} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>{b.profile?.full_name ?? 'Member'}</Text>
            <Button title="Unblock" variant="secondary" size="md" onPress={() => unblock(b.blocked_id)} />
          </View>
        ))}
      </Card>

      <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.xl, marginBottom: space.sm }}>HELP & LEGAL</Text>
      <Card>
        <Row icon="shield-checkmark-outline" label="Safety tips" onPress={() => router.push('/safety')} />
        <Row icon="document-text-outline" label="Community rules" onPress={() => router.push('/rules')} />
        <Row icon="lock-closed-outline" label="Privacy policy" onPress={() => router.push('/privacy')} />
        <Row icon="mail-outline" label="Contact the Passify Market team" value={SUPPORT_EMAIL}
          onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Passify%20Market`)} last />
      </Card>

      <Card style={{ marginTop: space.xl }}>
        <Row icon="trash-outline" label={deleting ? 'Deleting…' : 'Delete my account'} danger onPress={deleteAccount} last />
      </Card>
    </Screen>
  );
}

function Toggle({ label, value, onChange, last }: { label: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, minHeight: 56,
      borderBottomWidth: last ? 0 : 1, borderBottomColor: c.border }}>
      <Text variant="bodyStrong" style={{ flex: 1 }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.brand, false: c.surfaceAlt }} thumbColor="#fff"
        accessibilityLabel={label} />
    </View>
  );
}
