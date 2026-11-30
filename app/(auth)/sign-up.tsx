import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Header, Input, Screen, Text } from '@/components/ui';
import { supabase, friendlyError } from '@/lib/supabase';
import { isSchoolEmail } from '@/lib/catalog';
import { space, useColors } from '@/lib/theme';

export default function SignUp() {
  const c = useColors();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Enter your name as classmates know it.';
    if (!isSchoolEmail(email)) e.email = 'Use your Lancaster University Ghana email (…@student.lancaster.edu.gh or …@lancaster.edu.gh).';
    if (password.length < 8) e.password = 'Use at least 8 characters.';
    if (!agree) e.agree = 'Please accept the community rules to continue.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(), password,
      options: { data: { full_name: name.trim() } },
    });
    setBusy(false);
    if (error) {
      setErrors({ form: /already registered/i.test(error.message)
        ? 'This email already has an account. Sign in instead.' : friendlyError(error) });
      return;
    }
    router.push({ pathname: '/(auth)/verify', params: { email: email.trim().toLowerCase(), kind: 'signup' } });
  };

  return (
    <Screen scroll keyboard>
      <Header title="" />
      <Text variant="title">Create your account</Text>
      <Text color="textMuted" style={{ marginTop: 6, marginBottom: space.xxl }}>
        Passify Market is only for Lancaster University Ghana. We'll send a code to your school email.
      </Text>

      <Input label="Full name" value={name} onChangeText={setName} placeholder="Ama Mensah"
        autoComplete="name" textContentType="name" error={errors.name} icon="person-outline" />
      <Input label="School email" value={email} onChangeText={setEmail} placeholder="you@student.lancaster.edu.gh"
        autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress"
        error={errors.email} icon="mail-outline" />
      <Input label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters"
        secureTextEntry={!show} autoComplete="new-password" textContentType="newPassword" error={errors.password}
        icon="lock-closed-outline"
        right={<Pressable onPress={() => setShow(!show)} hitSlop={10} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.textFaint} /></Pressable>} />

      <Pressable onPress={() => setAgree(!agree)} accessibilityRole="checkbox" accessibilityState={{ checked: agree }}
        style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: space.sm }}>
        <Ionicons name={agree ? 'checkbox' : 'square-outline'} size={22} color={agree ? c.brand : c.textFaint} />
        <Text variant="small" color="textMuted" style={{ flex: 1 }}>
          I agree to the{' '}
          <Text variant="smallStrong" onPress={() => router.push('/rules')} style={{ textDecorationLine: 'underline' }}>community rules</Text>
          {' '}and{' '}
          <Text variant="smallStrong" onPress={() => router.push('/privacy')} style={{ textDecorationLine: 'underline' }}>privacy policy</Text>.
        </Text>
      </Pressable>
      {errors.agree && <Text variant="small" color="danger">{errors.agree}</Text>}
      {errors.form && (
        <View style={{ backgroundColor: c.dangerSoft, padding: space.md, borderRadius: 10, marginTop: space.md }}>
          <Text variant="small" color="danger">{errors.form}</Text>
        </View>
      )}

      <Button title="Send my code" onPress={submit} loading={busy} style={{ marginTop: space.xl }} />
      <Button title="I already have an account" variant="ghost" onPress={() => router.replace('/(auth)/sign-in')}
        style={{ marginTop: space.sm }} />
    </Screen>
  );
}
