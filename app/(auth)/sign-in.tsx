import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Header, Input, Screen, Text } from '@/components/ui';
import { supabase, friendlyError } from '@/lib/supabase';
import { isSchoolEmail } from '@/lib/catalog';
import { space, useColors } from '@/lib/theme';

export default function SignIn() {
  const c = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = email.trim().toLowerCase();
    if (!isSchoolEmail(e)) return setError('Use your Lancaster University Ghana email address.');
    if (!password) return setError('Enter your password.');
    setBusy(true); setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: e, password });
    setBusy(false);
    if (!error) return;
    if (/not confirmed/i.test(error.message)) {
      await supabase.auth.resend({ type: 'signup', email: e });
      router.push({ pathname: '/(auth)/verify', params: { email: e, kind: 'signup' } });
      return;
    }
    setError(/invalid login/i.test(error.message) ? 'That email and password don\'t match.' : friendlyError(error));
  };

  return (
    <Screen scroll keyboard>
      <Header title="" />
      <Text variant="title">Welcome back</Text>
      <Text color="textMuted" style={{ marginTop: 6, marginBottom: space.xxl }}>Sign in with your school email.</Text>

      <Input label="School email" value={email} onChangeText={setEmail} placeholder="you@student.lancaster.edu.gh"
        autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" icon="mail-outline" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry={!show}
        autoComplete="current-password" textContentType="password" icon="lock-closed-outline" onSubmitEditing={submit}
        right={<Pressable onPress={() => setShow(!show)} hitSlop={10} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.textFaint} /></Pressable>} />

      <Pressable onPress={() => router.push({ pathname: '/(auth)/forgot', params: { email } })} hitSlop={8}
        style={{ alignSelf: 'flex-end' }} accessibilityRole="button">
        <Text variant="smallStrong" color="textMuted">Forgot password?</Text>
      </Pressable>

      {error ? (
        <View style={{ backgroundColor: c.dangerSoft, padding: space.md, borderRadius: 10, marginTop: space.lg }}>
          <Text variant="small" color="danger">{error}</Text>
        </View>
      ) : null}

      <Button title="Sign in" onPress={submit} loading={busy} style={{ marginTop: space.xl }} />
      <Button title="Create an account" variant="ghost" onPress={() => router.replace('/(auth)/sign-up')}
        style={{ marginTop: space.sm }} />
    </Screen>
  );
}
