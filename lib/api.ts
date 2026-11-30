// Queries used across screens. Rules (who can see or change what) live in the
// database; these only shape the requests.
import { supabase } from '@/lib/supabase';
import type {
  CategoryKey, Condition, Conversation, Listing, ListingKind, Message, Profile, ProfileStats, Review,
} from '@/types/database';

export type MiniProfile = Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'member_type'>;
export type ListingWithSeller = Listing & { seller: MiniProfile };
export type InboxItem = Conversation & {
  listing: Pick<Listing, 'id' | 'title' | 'photos' | 'price' | 'price_type' | 'kind' | 'status' | 'seller_id' | 'sold_to'>;
  buyer: MiniProfile;
  seller: MiniProfile;
};

const MINI = 'id, full_name, avatar_url, member_type';
export const LISTING_SELECT = `*, seller:profiles!listings_seller_id_fkey(${MINI})`;
export const PAGE = 20;

export type Filters = {
  q?: string;
  category?: CategoryKey | null;
  kind?: ListingKind | null;
  condition?: Condition | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  freeOnly?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc';
};

export async function fetchListings(f: Filters, page = 0): Promise<ListingWithSeller[]> {
  let q = supabase.from('listings').select(LISTING_SELECT).in('status', ['active', 'reserved']);
  if (f.q?.trim()) q = q.textSearch('search', f.q.trim(), { type: 'websearch', config: 'english' });
  if (f.category) q = q.eq('category', f.category);
  if (f.kind) q = q.eq('kind', f.kind);
  if (f.condition) q = q.eq('condition', f.condition);
  if (f.freeOnly) q = q.eq('price_type', 'free');
  if (f.minPrice != null) q = q.gte('price', f.minPrice);
  if (f.maxPrice != null) q = q.lte('price', f.maxPrice);
  if (f.sort === 'price_asc') q = q.order('price', { ascending: true, nullsFirst: false });
  else if (f.sort === 'price_desc') q = q.order('price', { ascending: false, nullsFirst: false });
  q = q.order('bumped_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as ListingWithSeller[];
}

export async function fetchListing(id: string): Promise<ListingWithSeller | null> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as ListingWithSeller | null;
}

export async function fetchListingsByIds(ids: string[]): Promise<ListingWithSeller[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT).in('id', ids);
  if (error) throw error;
  const rows = (data ?? []) as unknown as ListingWithSeller[];
  return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as ListingWithSeller[];
}

export async function fetchMyListings(userId: string): Promise<ListingWithSeller[]> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT)
    .eq('seller_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as ListingWithSeller[];
}

export async function fetchMemberListings(userId: string): Promise<ListingWithSeller[]> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT)
    .eq('seller_id', userId).in('status', ['active', 'reserved', 'sold'])
    .order('status', { ascending: true }).order('bumped_at', { ascending: false }).limit(60);
  if (error) throw error;
  return (data ?? []) as unknown as ListingWithSeller[];
}

export async function fetchProfile(id: string): Promise<{ profile: Profile; stats: ProfileStats } | null> {
  const [{ data: profile }, { data: stats }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
    supabase.from('profile_stats').select('*').eq('id', id).maybeSingle(),
  ]);
  if (!profile) return null;
  return {
    profile: profile as Profile,
    stats: (stats as ProfileStats | null) ?? { id, rating: null, review_count: 0, deals: 0, active_listings: 0 },
  };
}

export type ReviewWithAuthor = Review & { reviewer: MiniProfile; listing: Pick<Listing, 'id' | 'title'> | null };
export async function fetchReviews(memberId: string): Promise<ReviewWithAuthor[]> {
  const { data, error } = await supabase.from('reviews')
    .select(`*, reviewer:profiles!reviews_reviewer_id_fkey(${MINI}), listing:listings(id, title)`)
    .eq('reviewee_id', memberId).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return (data ?? []) as unknown as ReviewWithAuthor[];
}

export async function fetchInbox(): Promise<InboxItem[]> {
  const { data, error } = await supabase.from('conversations')
    .select(`*, listing:listings(id, title, photos, price, price_type, kind, status, seller_id, sold_to),
             buyer:profiles!conversations_buyer_id_fkey(${MINI}),
             seller:profiles!conversations_seller_id_fkey(${MINI})`)
    .not('last_message_at', 'is', null)
    .order('last_message_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as InboxItem[];
}

export async function fetchConversation(id: string): Promise<InboxItem | null> {
  const { data, error } = await supabase.from('conversations')
    .select(`*, listing:listings(id, title, photos, price, price_type, kind, status, seller_id, sold_to),
             buyer:profiles!conversations_buyer_id_fkey(${MINI}),
             seller:profiles!conversations_seller_id_fkey(${MINI})`)
    .eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as InboxItem | null;
}

export async function fetchMessages(conversationId: string, before?: string): Promise<Message[]> {
  let q = supabase.from('messages').select('*').eq('conversation_id', conversationId)
    .order('created_at', { ascending: false }).limit(50);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Message[];
}

export const isUnread = (c: Conversation, me: string) => {
  if (!c.last_message_at || c.last_sender_id === me) return false;
  const read = c.buyer_id === me ? c.buyer_last_read_at : c.seller_last_read_at;
  return new Date(c.last_message_at) > new Date(read);
};

export async function startConversation(listingId: string): Promise<string> {
  const { data, error } = await supabase.rpc('start_conversation', { p_listing: listingId });
  if (error) throw error;
  return data as string;
}
