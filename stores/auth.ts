import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { supabase, isConfigured } from '@/lib/supabase';
import type { Profile } from '@/types/database';

type AuthState = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  init: () => () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  session: null,
  profile: null,

  init: () => {
    if (!isConfigured) { set({ ready: true }); return () => {}; }
    supabase.auth.getSession().then(async ({ data }) => {
      set({ session: data.session });
      if (data.session) await get().refreshProfile();
      set({ ready: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const changed = session?.user.id !== get().session?.user.id;
      set({ session });
      if (!session) set({ profile: null });
      else if (changed) get().refreshProfile();
    });
    return () => data.subscription.unsubscribe();
  },

  refreshProfile: async () => {
    const uid = get().session?.user.id;
    if (!uid) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    set({ profile: (data as Profile | null) ?? null });
  },

  signOut: async () => {
    const uid = get().session?.user.id;
    // Stop push to this device before the session ends.
    const token = (globalThis as { __pushToken?: string }).__pushToken;
    if (uid && token) await supabase.from('push_tokens').delete().eq('token', token);
    await supabase.auth.signOut();
    set({ session: null, profile: null });
  },
}));

export const useUserId = () => useAuth((s) => s.session?.user.id ?? null);
