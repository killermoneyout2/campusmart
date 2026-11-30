import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const isConfigured = SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

// Phones keep the session in the secure keychain/keystore. SecureStore caps a
// value at 2 KB, so long sessions are split into chunks. The web uses localStorage.
const CHUNK = 1800;
const secureStorage = {
  async getItem(key: string) {
    const count = await SecureStore.getItemAsync(`${key}.n`);
    if (!count) return SecureStore.getItemAsync(key);
    let out = '';
    for (let i = 0; i < Number(count); i++) out += (await SecureStore.getItemAsync(`${key}.${i}`)) ?? '';
    return out;
  },
  async setItem(key: string, value: string) {
    const parts = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < parts; i++) await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    await SecureStore.setItemAsync(`${key}.n`, String(parts));
  },
  async removeItem(key: string) {
    const count = Number((await SecureStore.getItemAsync(`${key}.n`)) ?? 0);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.n`);
    await SecureStore.deleteItemAsync(key);
  },
};

const storage = Platform.OS === 'web'
  ? (typeof window !== 'undefined' ? window.localStorage : undefined)
  : secureStorage;

// Untyped client: rows are cast to the types in types/database.ts where they are read.
export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://not-configured.supabase.co',
  isConfigured ? SUPABASE_ANON_KEY : 'not-configured-key-not-configured',
  { auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } },
);

export const photoUrl = (path: string | null | undefined, bucket: 'listing-photos' | 'avatars' = 'listing-photos') =>
  !path ? null : path.startsWith('http') ? path : `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;

// Database errors raised by our rules carry a readable message; others get a generic one.
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? '';
  if (!msg) return 'Something went wrong. Please try again.';
  if (/network|fetch|Failed to fetch|timed out/i.test(msg)) return 'No connection. Check your internet and try again.';
  if (/JWT|token/i.test(msg)) return 'Your session expired. Please sign in again.';
  if (/violates|duplicate key|syntax|relation|column/i.test(msg)) return 'Something went wrong. Please try again.';
  return msg;
}
