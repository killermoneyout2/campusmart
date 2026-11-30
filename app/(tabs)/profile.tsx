import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Card, Row, Screen, Stars, Text } from '@/components/ui';
import { fetchProfile } from '@/lib/api';
import { confirm } from '@/lib/dialog';
import { space, useColors } from '@/lib/theme';
import { useAuth } from '@/stores/auth';
import { useSavedStore } from '@/hooks/useSaved';
import type { ProfileStats } from '@/types/database';

export default function Me() {
  const c = useColors();
  const profile = useAuth((s) => s.profile);
  const email = useAuth((s) => s.session?.user.email);
  const signOut = useAuth((s) => s.signOut);
  const savedCount = useSavedStore((s) => s.ids.size);
  const [stats, setStats] = useState<ProfileStats | null>(null);

  useFocusEffect(useCallback(() => {
    if (profile) fetchProfile(profile.id).then((r) => setStats(r?.stats ?? null)).catch(() => {});
  }, [profile]));

  if (!profile) return <Screen><View /></Screen>;

  return (
    <Screen scroll>
      <Text variant="title" style={{ marginBottom: space.lg }}>Me</Text>

      <Card onPress={() => router.push(`/member/${profile.id}`)} style={{ padding: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Avatar name={profile.full_name} url={profile.avatar_url} size={64} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text variant="heading" numberOfLines={1}>{profile.full_name}</Text>
              <Ionicons name="checkmark-circle" size={17} color={c.success} />
            </View>
            <Text variant="small" color="textMuted" numberOfLines={1}>{email}</Text>
            <Text variant="small" color="textMuted">
              {profile.member_type === 'staff' ? 'Staff' : 'Student'}{profile.programme ? ` · ${profile.programme}` : ''}
              {profile.year_of_study ? ` · Year ${profile.year_of_study}` : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
        </View>
        {stats && (
          <View style={{ flexDirection: 'row', marginTop: space.lg, gap: space.md }}>
            <Stat label="Rating" value={stats.rating != null ? String(stats.rating) : '–'}
              extra={stats.rating != null ? <Stars rating={Number(stats.rating)} size={11} /> : null} />
            <Stat label="Deals" value={String(stats.deals)} />
            <Stat label="For sale" value={String(stats.active_listings)} />
          </View>
        )}
      </Card>

      <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.xxl, marginBottom: space.sm }}>BUYING & SELLING</Text>
      <Card>
        <Row icon="pricetags-outline" label="My listings" onPress={() => router.push('/my-listings')} />
        <Row icon="heart-outline" label="Saved" value={savedCount ? String(savedCount) : undefined} onPress={() => router.push('/saved')} />
        <Row icon="star-outline" label="My reviews" onPress={() => router.push(`/member/${profile.id}`)} />
        <Row icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} last />
      </Card>

      <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.xl, marginBottom: space.sm }}>ACCOUNT</Text>
      <Card>
        <Row icon="person-outline" label="Edit profile" onPress={() => router.push('/edit-profile')} />
        <Row icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
        {profile.is_admin && <Row icon="shield-half-outline" label="Moderation" onPress={() => router.push('/admin')} />}
        <Row icon="shield-checkmark-outline" label="Safety tips" onPress={() => router.push('/safety')} />
        <Row icon="document-text-outline" label="Community rules" onPress={() => router.push('/rules')} last />
      </Card>

      <Card style={{ marginTop: space.xl }}>
        <Row icon="log-out-outline" label="Sign out" danger last
          onPress={async () => { if (await confirm('Sign out?', 'You can sign back in with your school email.', { confirm: 'Sign out' })) signOut(); }} />
      </Card>

      <Text variant="small" color="textFaint" style={{ textAlign: 'center', marginTop: space.xxl }}>
        Passify Market 2.0 · Part of Passify · Made by TTR Foundry and Africode Studios
      </Text>
    </Screen>
  );
}

function Stat({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: 12, padding: space.md }}>
      <Text variant="heading">{value}</Text>
      {extra}
      <Text variant="small" color="textMuted">{label}</Text>
    </View>
  );
}
