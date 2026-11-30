// Pick, shrink and upload photos. Phones take 3–5 MB pictures; students pay for
// data, so every photo is resized to 1280 px and saved as a ~150–250 KB JPEG.
import { Platform } from 'react-native';
import { notify } from '@/lib/dialog';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '@/lib/supabase';

export async function pickPhotos(limit: number, fromCamera = false): Promise<string[]> {
  if (limit <= 0) return [];
  const perm = fromCamera
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    notify('Permission needed', fromCamera
      ? 'Allow camera access in your phone settings to take photos for your listing.'
      : 'Allow photo access in your phone settings to add pictures.');
    return [];
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], quality: 1,
    allowsMultipleSelection: !fromCamera && limit > 1, selectionLimit: limit,
  };
  const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled) return [];
  return res.assets.slice(0, limit).map((a) => a.uri);
}

async function shrink(uri: string, maxSide: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: maxSide });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG });
  return out.uri;
}

// Uploads into "<user id>/..." (the storage rules only allow your own folder).
export async function uploadPhoto(uri: string, userId: string, bucket: 'listing-photos' | 'avatars'): Promise<string> {
  const small = await shrink(uri, bucket === 'avatars' ? 400 : 1280);
  const body = await (await fetch(small)).arrayBuffer();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, body, {
    contentType: 'image/jpeg', cacheControl: '31536000', upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function removePhotos(paths: string[], bucket: 'listing-photos' | 'avatars' = 'listing-photos') {
  const own = paths.filter((p) => p && !p.startsWith('http'));
  if (own.length) await supabase.storage.from(bucket).remove(own);
}

export const isWeb = Platform.OS === 'web';
