import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Header, Input, Screen, Text, tap } from '@/components/ui';
import { REPORT_REASONS } from '@/lib/catalog';
import { notify } from '@/lib/dialog';
import { friendlyError, supabase } from '@/lib/supabase';
import { radius, space, useColors } from '@/lib/theme';
import { useUserId } from '@/stores/auth';
import type { ReportReason } from '@/types/database';

// Report a listing (?listing=), a member (?member=) or a message (?message=).
export default function Report() {
  const c = useColors();
  const me = useUserId()!;
  const params = useLocalSearchParams<{ listing?: string; member?: string; message?: string }>();
  const target = params.message ? 'message' : params.listing ? 'listing' : 'member';
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!reason) return;
    setBusy(true);
    const { error } = await supabase.from('reports').insert({
      reporter_id: me, target_type: target, reason, details: details.trim() || null,
      listing_id: params.listing ?? null, member_id: params.member ?? null, message_id: params.message ?? null,
    });
    setBusy(false);
    if (error) return notify('Couldn\'t send report', friendlyError(error));
    tap('success'); setSent(true);
  };

  if (sent) return (
    <Screen>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl }}>
        <Ionicons name="checkmark-circle" size={64} color={c.success} />
        <Text variant="title" style={{ marginTop: space.lg, textAlign: 'center' }}>Thanks for telling us</Text>
        <Text color="textMuted" style={{ marginTop: space.sm, textAlign: 'center' }}>
          A Passify Market moderator will review it. We'll send you a notification when it's done. The other person isn't told who reported them.
        </Text>
        <Button title="Done" onPress={() => router.back()} style={{ marginTop: space.xxl, alignSelf: 'stretch' }} />
      </View>
    </Screen>
  );

  return (
    <Screen scroll keyboard>
      <Header title={`Report ${target === 'listing' ? 'listing' : target === 'message' ? 'message' : 'member'}`} />
      <Text color="textMuted" style={{ marginBottom: space.lg }}>
        What's wrong? Reports are private. If you feel unsafe right now, contact campus security first.
      </Text>
      <View style={{ gap: space.sm }}>
        {REPORT_REASONS.map((r) => (
          <Pressable key={r.key} onPress={() => { tap(); setReason(r.key); }} accessibilityRole="radio" accessibilityLabel={r.label}
            accessibilityState={{ checked: reason === r.key }}
            style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md, borderWidth: 1.5,
              borderColor: reason === r.key ? c.text : c.border, backgroundColor: c.surface }}>
            <Ionicons name={reason === r.key ? 'radio-button-on' : 'radio-button-off'} size={20} color={reason === r.key ? c.text : c.textFaint} />
            <Text variant="bodyStrong" style={{ marginLeft: 12 }}>{r.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: space.xl }}>
        <Input label="Anything else we should know? (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
      </View>
      <Button title="Send report" onPress={submit} loading={busy} disabled={!reason} />
    </Screen>
  );
}
