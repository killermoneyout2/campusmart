import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Button, Chip, Header, Input, Screen, Text, tap } from '@/components/ui';
import { pickPhotos, removePhotos, uploadPhoto } from '@/lib/photos';
import { notify } from '@/lib/dialog';
import { friendlyError, supabase } from '@/lib/supabase';
import { space, useColors } from '@/lib/theme';
import { useAuth } from '@/stores/auth';

export default function EditProfile() {
  const c = useColors();
  const profile = useAuth((s) => s.profile)!;
  const refresh = useAuth((s) => s.refreshProfile);
  const [name, setName] = useState(profile.full_name);
  const [programme, setProgramme] = useState(profile.programme ?? '');
  const [year, setYear] = useState<number | null>(profile.year_of_study);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [avatar, setAvatar] = useState<{ local?: string; path: string | null }>({ path: profile.avatar_url });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async () => {
    const [uri] = await pickPhotos(1);
    if (uri) setAvatar({ local: uri, path: avatar.path });
  };

  const save = async () => {
    if (name.trim().length < 2) return setError('Enter your name.');
    setBusy(true);
    try {
      let avatarPath = avatar.path;
      if (avatar.local) avatarPath = await uploadPhoto(avatar.local, profile.id, 'avatars');
      const { error } = await supabase.from('profiles').update({
        full_name: name.trim(), programme: programme.trim() || null, year_of_study: year,
        bio: bio.trim() || null, avatar_url: avatarPath,
      }).eq('id', profile.id);
      if (error) throw error;
      if (avatar.local && profile.avatar_url && profile.avatar_url !== avatarPath) removePhotos([profile.avatar_url], 'avatars').catch(() => {});
      await refresh(); tap('success'); router.back();
    } catch (e) { notify('Couldn\'t save', friendlyError(e)); }
    setBusy(false);
  };

  return (
    <Screen scroll keyboard>
      <Header title="Edit profile" />
      <Pressable onPress={pick} style={{ alignSelf: 'center', marginVertical: space.lg }} accessibilityRole="button" accessibilityLabel="Change photo">
        {avatar.local ? (
          <View style={{ width: 96, height: 96, borderRadius: 48, overflow: 'hidden' }}>
            <Avatar name={name} url={avatar.local} size={96} />
          </View>
        ) : <Avatar name={name} url={avatar.path} size={96} />}
        <View style={{ position: 'absolute', right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: c.brand,
          alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: c.bg }}>
          <Ionicons name="camera" size={15} color={c.onBrand} />
        </View>
      </Pressable>

      <Input label="Full name" value={name} onChangeText={setName} maxLength={60} error={error} />
      <Input label="Programme (optional)" value={programme} onChangeText={setProgramme} maxLength={80} placeholder="e.g. BSc Computer Science" />
      <Text variant="smallStrong" color="textMuted" style={{ marginBottom: 8 }}>Year of study (optional)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginBottom: space.lg }}>
        {[1, 2, 3, 4].map((y) => <Chip key={y} label={`Year ${y}`} active={year === y} onPress={() => setYear(year === y ? null : y)} />)}
        <Chip label="Postgrad" active={year === 5} onPress={() => setYear(year === 5 ? null : 5)} />
      </View>
      <Input label="About you (optional)" value={bio} onChangeText={setBio} multiline maxLength={280}
        placeholder="What do you usually sell? Where on campus can people meet you?" hint={`${bio.length}/280`} />
      <Button title="Save" onPress={save} loading={busy} />
    </Screen>
  );
}
