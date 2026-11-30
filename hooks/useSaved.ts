// Saved listings: a set of ids loaded once, toggled optimistically.
import { useEffect } from 'react';
import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { tap } from '@/components/ui';

type SavedState = {
  ids: Set<string>;
  load: (userId: string) => Promise<void>;
  toggle: (userId: string, listingId: string) => Promise<void>;
};

export const useSavedStore = create<SavedState>((set, get) => ({
  ids: new Set(),
  load: async () => {
    const { data } = await supabase.from('saved_listings').select('listing_id').order('created_at', { ascending: false });
    set({ ids: new Set((data ?? []).map((r: { listing_id: string }) => r.listing_id)) });
  },
  toggle: async (userId, listingId) => {
    const had = get().ids.has(listingId);
    const next = new Set(get().ids);
    had ? next.delete(listingId) : next.add(listingId);
    set({ ids: next });
    tap(had ? 'light' : 'success');
    const { error } = had
      ? await supabase.from('saved_listings').delete().eq('user_id', userId).eq('listing_id', listingId)
      : await supabase.from('saved_listings').insert({ user_id: userId, listing_id: listingId });
    if (error) {
      const back = new Set(get().ids);
      had ? back.add(listingId) : back.delete(listingId);
      set({ ids: back });
    }
  },
}));

export function useSavedSync(userId: string | null) {
  useEffect(() => { if (userId) useSavedStore.getState().load(userId); else useSavedStore.setState({ ids: new Set() }); }, [userId]);
}
