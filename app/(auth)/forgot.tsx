import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Header, Input, Screen, Text } from '@/components/ui';
import { supabase, friendlyError } from '@/lib/supabase';
import { isSchoolEmail } from '@/lib/catalog';
import { space } from '@/lib/theme';

export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = email.trim().toLowerCase();
    if (!isSchoolEmail(e)) return setError('Use your Lancaster University Ghana email address.');
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(e);
    setBusy(false);
    if (error) return setError(friendlyError(error));
    router.push({ pathname: '/(auth)/verify', params: { email: e, kind: 'recovery' } });
  };

  return (
    <Screen scroll keyboard>
      <Header title="" />
      <Text variant="title">Reset your password</Text>
      <Text color="textMuted" style={{ marginTop: 6, marginBottom: space.xxl }}>
        We'll email you a code. Enter it on the next screen to choose a new password.
      </Text>
      <Input label="School email" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" autoComplete="email" icon="mail-outline" error={error} />
      <Button title="Send code" onPress={submit} loading={busy} />
    </Screen>
  );
}
