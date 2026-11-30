// Inbox and unread counts, kept live with Supabase Realtime.
import { useEffect } from 'react';
import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { fetchInbox, isUnread, type InboxItem } from '@/lib/api';

type InboxState = {
  items: InboxItem[];
  loaded: boolean;
  unreadNotifications: number;
  refresh: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
};

export const useInbox = create<InboxState>((set) => ({
  items: [],
  loaded: false,
  unreadNotifications: 0,
  refresh: async () => {
    try { set({ items: await fetchInbox(), loaded: true }); } catch { set({ loaded: true }); }
  },
  refreshNotifications: async () => {
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true })
      .is('read_at', null).neq('type', 'message');
    set({ unreadNotifications: count ?? 0 });
  },
}));

export function useUnreadChats(me: string | null) {
  return useInbox((s) => (me ? s.items.filter((c) => isUnread(c, me)).length : 0));
}

// Mounted once at the root for the signed-in member.
export function useInboxSync(userId: string | undefined) {
  useEffect(() => {
    if (!userId) { useInbox.setState({ items: [], loaded: false, unreadNotifications: 0 }); return; }
    const { refresh, refreshNotifications } = useInbox.getState();
    refresh(); refreshNotifications();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => { if (timer) clearTimeout(timer); timer = setTimeout(refresh, 250); };
    const ch = supabase.channel(`inbox-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, soon)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => useInbox.getState().refreshNotifications())
      .subscribe();
    return () => { if (timer) clearTimeout(timer); supabase.removeChannel(ch); };
  }, [userId]);
}
