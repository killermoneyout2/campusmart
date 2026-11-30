import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Header, Screen, Text, tap } from '@/components/ui';
import { supabase, friendlyError } from '@/lib/supabase';
import { font, radius, space, useColors } from '@/lib/theme';

const LENGTH = 6;

// Enter the 6-digit code from the email. kind=signup finishes sign-up;
// kind=recovery continues to the new-password screen.
export default function Verify() {
  const c = useColors();
  const { email, kind } = useLocalSearchParams<{ email: string; kind: 'signup' | 'recovery' }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(45);
  const input = useRef<TextInput>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value = code) => {
    if (value.length !== LENGTH) return;
    setBusy(true); setError('');
    const { error } = await supabase.auth.verifyOtp({ email, token: value, type: kind === 'recovery' ? 'recovery' : 'signup' });
    setBusy(false);
    if (error) {
      tap('warning');
      setError(/expired|invalid/i.test(error.message) ? 'That code is wrong or has expired. Check the latest email or send a new code.' : friendlyError(error));
      setCode('');
      return;
    }
    tap('success');
    if (kind === 'recovery') router.replace('/(auth)/reset');
    // For sign-up the root layout moves the new member into the app.
  };

  const resend = async () => {
    setWait(45); setError('');
    const { error } = kind === 'recovery'
      ? await supabase.auth.resetPasswordForEmail(email)
      : await supabase.auth.resend({ type: 'signup', email });
    if (error) setError(friendlyError(error));
  };

  return (
    <Screen scroll keyboard>
      <Header title="" />
      <Text variant="title">Check your email</Text>
      <Text color="textMuted" style={{ marginTop: 6 }}>
        We sent a {LENGTH}-digit code to <Text variant="bodyStrong">{email}</Text>. It can take a minute; check your junk folder too.
      </Text>

      <Pressable onPress={() => input.current?.focus()} style={{ flexDirection: 'row', gap: 8, marginTop: space.xxl, justifyContent: 'center' }}
        accessibilityLabel="Verification code">
        {Array.from({ length: LENGTH }).map((_, i) => (
          <View key={i} style={{ width: 48, height: 58, borderRadius: radius.md, borderWidth: 1.5,
            borderColor: error ? c.danger : i === code.length ? c.brand : c.border, backgroundColor: c.surface,
            alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.heading, fontSize: 24 }}>{code[i] ?? ''}</Text>
          </View>
        ))}
      </Pressable>
      <TextInput ref={input} value={code} autoFocus keyboardType="number-pad" maxLength={LENGTH}
        textContentType="oneTimeCode" autoComplete="one-time-code"
        onChangeText={(t) => { const v = t.replace(/\D/g, ''); setCode(v); setError(''); if (v.length === LENGTH) verify(v); }}
        style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }} />

      {error ? <Text variant="small" color="danger" style={{ marginTop: space.md, textAlign: 'center' }}>{error}</Text> : null}

      <Button title="Verify" onPress={() => verify()} loading={busy} disabled={code.length !== LENGTH} style={{ marginTop: space.xxl }} />
      <Button title={wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'} variant="ghost"
        disabled={wait > 0} onPress={resend} style={{ marginTop: space.sm }} />
    </Screen>
  );
}
