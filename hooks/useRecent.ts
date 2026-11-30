// Recently viewed listings, kept on the device.
import { create } from 'zustand';
import { prefs } from '@/lib/prefs';

type RecentState = { ids: string[]; add: (id: string) => void; clear: () => void };

export const useRecent = create<RecentState>((set, get) => ({
  ids: [],
  add: (id) => {
    const ids = [id, ...get().ids.filter((x) => x !== id)].slice(0, 12);
    set({ ids });
    prefs.setJSON('recent', ids);
  },
  clear: () => { set({ ids: [] }); prefs.setJSON('recent', []); },
}));

prefs.getJSON<string[]>('recent', []).then((ids) => useRecent.setState({ ids }));
