// Small device preferences (theme, onboarding seen, recently viewed).
// AsyncStorage works on phones and falls back to localStorage on the web.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = (k: string) => `passifymarket.${k}`;

export const prefs = {
  async get(k: string): Promise<string | null> {
    try { return await AsyncStorage.getItem(KEY(k)); } catch { return null; }
  },
  async set(k: string, v: string): Promise<void> {
    try { await AsyncStorage.setItem(KEY(k), v); } catch { /* storage unavailable */ }
  },
  async getJSON<T>(k: string, fallback: T): Promise<T> {
    const raw = await prefs.get(k);
    if (!raw) return fallback;
    try { return JSON.parse(raw) as T; } catch { return fallback; }
  },
  async setJSON(k: string, v: unknown): Promise<void> {
    await prefs.set(k, JSON.stringify(v));
  },
};
