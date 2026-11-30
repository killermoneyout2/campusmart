// Types for supabase/migrations/001_core.sql. Keep in step with the SQL
// (or regenerate with `supabase gen types typescript` once the CLI is set up).

export type MemberType = 'student' | 'staff';
export type ListingKind = 'offer' | 'wanted';
export type ListingStatus = 'active' | 'reserved' | 'sold' | 'hidden';
export type PriceType = 'fixed' | 'negotiable' | 'free';
export type Condition = 'new' | 'like_new' | 'good' | 'fair';
export type CategoryKey =
  | 'textbooks' | 'notes' | 'electronics' | 'clothing' | 'hostel'
  | 'services' | 'food' | 'events' | 'other';
export type ReportReason = 'scam' | 'prohibited' | 'offensive' | 'harassment' | 'spam' | 'other';
export type ReportTarget = 'listing' | 'member' | 'message';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export type NotificationType = 'message' | 'saved' | 'price_drop' | 'review' | 'report_update' | 'moderation' | 'sold';

export type Profile = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  member_type: MemberType;
  programme: string | null;
  year_of_study: number | null;
  bio: string | null;
  notify_messages: boolean;
  notify_saves: boolean;
  notify_price_drops: boolean;
  is_admin: boolean;
  is_banned: boolean;
  banned_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type Listing = {
  id: string;
  seller_id: string;
  kind: ListingKind;
  title: string;
  description: string;
  category: CategoryKey;
  price: number | null;
  price_type: PriceType;
  condition: Condition | null;
  photos: string[];
  status: ListingStatus;
  hidden_reason: string | null;
  sold_to: string | null;
  sold_at: string | null;
  view_count: number;
  bumped_at: string;
  created_at: string;
  updated_at: string;
};

export type Conversation = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  last_sender_id: string | null;
  buyer_last_read_at: string;
  seller_last_read_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export type Review = {
  id: string;
  listing_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export type Report = {
  id: string;
  reporter_id: string;
  target_type: ReportTarget;
  listing_id: string | null;
  member_id: string | null;
  message_id: string | null;
  message_snapshot: string | null;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
};

export type AppNotification = {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, string>;
  read_at: string | null;
  created_at: string;
};

export type ProfileStats = {
  id: string;
  rating: number | null;
  review_count: number;
  deals: number;
  active_listings: number;
};

export type AdminStats = {
  members: number; students: number; staff: number; new_members_7d: number;
  active_listings: number; listings_7d: number; deals: number; deals_value: number;
  conversations: number; messages_7d: number; open_reports: number; banned: number;
  by_category: Partial<Record<CategoryKey, number>>;
};

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, 'id' | 'full_name' | 'member_type'>;
      listings: Table<Listing, 'seller_id' | 'title' | 'category'>;
      conversations: Table<Conversation, 'listing_id' | 'buyer_id' | 'seller_id'>;
      messages: Table<Message, 'conversation_id' | 'sender_id' | 'body'>;
      saved_listings: Table<{ user_id: string; listing_id: string; created_at: string }, 'user_id' | 'listing_id'>;
      reviews: Table<Review, 'listing_id' | 'reviewer_id' | 'reviewee_id' | 'rating'>;
      reports: Table<Report, 'reporter_id' | 'target_type' | 'reason'>;
      notifications: Table<AppNotification, 'user_id' | 'type' | 'title' | 'body'>;
      push_tokens: Table<{ token: string; user_id: string; platform: string | null; updated_at: string }, 'token' | 'user_id'>;
      blocks: Table<{ blocker_id: string; blocked_id: string; created_at: string }, 'blocker_id' | 'blocked_id'>;
    };
    Views: {
      profile_stats: { Row: ProfileStats; Relationships: [] };
    };
    Functions: {
      start_conversation: { Args: { p_listing: string }; Returns: string };
      mark_conversation_read: { Args: { conv: string }; Returns: undefined };
      record_listing_view: { Args: { p_listing: string }; Returns: undefined };
      bump_listing: { Args: { p_listing: string }; Returns: undefined };
      listing_buyers: { Args: { p_listing: string }; Returns: { id: string; full_name: string; avatar_url: string | null }[] };
      delete_my_account: { Args: Record<string, never>; Returns: undefined };
      admin_set_listing_hidden: { Args: { p_listing: string; p_hidden: boolean; p_reason?: string | null }; Returns: undefined };
      admin_set_banned: { Args: { p_member: string; p_banned: boolean; p_reason?: string | null }; Returns: undefined };
      admin_resolve_report: { Args: { p_report: string; p_status: 'resolved' | 'dismissed'; p_note?: string | null }; Returns: undefined };
      admin_set_admin: { Args: { p_member: string; p_admin: boolean }; Returns: undefined };
      admin_stats: { Args: Record<string, never>; Returns: AdminStats };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
