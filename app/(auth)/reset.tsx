import { useState } from 'react';
import { router } from 'expo-router';
import { Button, Input, Screen, Text, tap } from '@/components/ui';
import { supabase, friendlyError } from '@/lib/supabase';
import { space } from '@/lib/theme';

// Reached after a recovery code is verified (the member is signed in at this point).
export default function Reset() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (password.length < 8) return setError('Use at least 8 characters.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    tap('success');
    router.replace('/');
  };

  return (
    <Screen scroll keyboard>
      <Text variant="title" style={{ marginTop: space.xxl }}>Choose a new password</Text>
      <Text color="textMuted" style={{ marginTop: 6, marginBottom: space.xxl }}>You'll use it to sign in from now on.</Text>
      <Input label="New password" value={password} onChangeText={setPassword} secureTextEntry autoFocus
        autoComplete="new-password" textContentType="newPassword" icon="lock-closed-outline" error={error} />
      <Button title="Save and continue" onPress={save} loading={busy} />
    </Screen>
  );
}
