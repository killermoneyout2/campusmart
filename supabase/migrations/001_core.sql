-- CampusMart core schema: members, listings, saved items, chat, reviews,
-- blocks, reports, notifications and admin tools.
--
-- Rules that matter are enforced here, not in the app:
--   * only Lancaster University Ghana addresses can sign up
--   * row-level security on every table; members only see what they should
--   * banned members cannot post or message; blocked members vanish from each other
--   * admins (school moderators) moderate listings and members, but cannot read chats;
--     a reported message is copied into the report instead
--   * rate limits on listings, messages and reports

-- ── Helpers ────────────────────────────────────────────────────────────────

-- 'student' / 'staff' for a school address, null for anything else.
create or replace function public.member_type_for(email text) returns text
language sql immutable as $$
  select case
    when lower(trim(email)) like '%@student.lancaster.edu.gh' then 'student'
    when lower(trim(email)) like '%@lancaster.edu.gh'         then 'staff'
  end
$$;

-- True for the database owner (SQL editor, migrations) and the service role:
-- trusted callers that bypass member-level safeguards.
create or replace function public.is_trusted_caller() returns boolean
language sql stable as $$
  select current_user not in ('authenticated', 'anon') or coalesce(auth.role(), '') = 'service_role'
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- ── Profiles ───────────────────────────────────────────────────────────────

create table public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  full_name          text not null check (char_length(trim(full_name)) between 2 and 60),
  avatar_url         text,
  member_type        text not null check (member_type in ('student', 'staff')),
  programme          text check (char_length(programme) <= 80),
  year_of_study      smallint check (year_of_study between 1 and 8),
  bio                text check (char_length(bio) <= 280),
  notify_messages    boolean not null default true,
  notify_saves       boolean not null default true,
  notify_price_drops boolean not null default true,
  is_admin           boolean not null default false,
  is_banned          boolean not null default false,
  banned_reason      text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Sign-up gate: refuse any address outside the school.
create or replace function public.guard_school_email() returns trigger
language plpgsql as $$
begin
  if public.member_type_for(new.email) is null then
    raise exception 'CampusMart is for Lancaster University Ghana. Sign up with your school email address.'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger auth_users_school_only before insert or update of email on auth.users
  for each row execute function public.guard_school_email();

-- Profile created at sign-up from the name on the form.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, member_type)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)), 60),
    public.member_type_for(new.email)
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger auth_users_profile after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_banned(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_banned from public.profiles where id = uid), false)
$$;

-- Members cannot promote themselves, unban themselves or change their type.
create or replace function public.guard_profile_update() returns trigger
language plpgsql as $$
begin
  if not public.is_admin() and not public.is_trusted_caller() then
    new.is_admin      := old.is_admin;
    new.is_banned     := old.is_banned;
    new.banned_reason := old.banned_reason;
    new.member_type   := old.member_type;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ── Blocks ─────────────────────────────────────────────────────────────────

create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks
                 where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- ── Listings ───────────────────────────────────────────────────────────────

create table public.listings (
  id            uuid primary key default gen_random_uuid(),
  seller_id     uuid not null references public.profiles(id) on delete cascade,
  kind          text not null default 'offer' check (kind in ('offer', 'wanted')),
  title         text not null check (char_length(trim(title)) between 3 and 80),
  description   text not null default '' check (char_length(description) <= 2000),
  category      text not null check (category in (
                  'textbooks', 'notes', 'electronics', 'clothing', 'hostel',
                  'services', 'food', 'events', 'other')),
  price         numeric(10, 2) check (price >= 0 and price <= 1000000),
  price_type    text not null default 'fixed' check (price_type in ('fixed', 'negotiable', 'free')),
  condition     text check (condition in ('new', 'like_new', 'good', 'fair')),
  photos        text[] not null default '{}' check (cardinality(photos) <= 5),
  status        text not null default 'active' check (status in ('active', 'reserved', 'sold', 'hidden')),
  hidden_reason text,
  sold_to       uuid references public.profiles(id) on delete set null,
  sold_at       timestamptz,
  view_count    integer not null default 0,
  bumped_at     timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  search        tsvector generated always as (
                  setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
                  setweight(to_tsvector('english', coalesce(description, '')), 'B')) stored,
  -- An offer needs a price unless it is free; a wanted post's price is an optional budget.
  check (price_type <> 'free' or coalesce(price, 0) = 0),
  check (kind = 'wanted' or price_type = 'free' or price is not null)
);

create index listings_feed_idx     on public.listings (status, bumped_at desc);
create index listings_category_idx on public.listings (category, status, bumped_at desc);
create index listings_seller_idx   on public.listings (seller_id, created_at desc);
create index listings_search_idx   on public.listings using gin (search);

create trigger listings_touch before update on public.listings
  for each row execute function public.touch_updated_at();

-- Rate limit and starting state for new listings.
create or replace function public.guard_listing_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if (select count(*) from public.listings
      where seller_id = new.seller_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'You can post up to 10 listings a day. Try again tomorrow.'
      using errcode = 'check_violation';
  end if;
  new.status := 'active'; new.hidden_reason := null; new.sold_to := null; new.sold_at := null;
  new.view_count := 0; new.bumped_at := now(); new.created_at := now();
  return new;
end $$;

create trigger listings_guard_insert before insert on public.listings
  for each row execute function public.guard_listing_insert();

-- Owners edit their listing; only admins hide or unhide; bump once a day;
-- "sold to" must be someone who messaged about the listing.
-- Runs with the caller's rights on purpose: is_trusted_caller() must see who is calling.
create or replace function public.guard_listing_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin() or public.is_trusted_caller() then
    if new.status = 'sold' and old.status <> 'sold' then new.sold_at := now(); end if;
    return new;
  end if;

  if old.status = 'hidden' then
    raise exception 'This listing was hidden by a moderator and can no longer be changed.'
      using errcode = 'insufficient_privilege';
  end if;
  if new.status = 'hidden' then
    raise exception 'Only moderators can hide a listing.' using errcode = 'insufficient_privilege';
  end if;

  new.view_count := old.view_count; new.hidden_reason := old.hidden_reason;
  new.seller_id := old.seller_id; new.created_at := old.created_at;

  -- bumped_at only moves through bump_listing().
  if coalesce(current_setting('campusmart.bump', true), '') <> new.id::text then
    new.bumped_at := old.bumped_at;
  end if;

  if new.status = 'sold' then
    if old.status <> 'sold' then new.sold_at := now(); end if;
    if new.sold_to is not null and not exists (
         select 1 from public.conversations c
         where c.listing_id = new.id and c.buyer_id = new.sold_to) then
      raise exception 'You can only mark it sold to someone who messaged you about it.'
        using errcode = 'check_violation';
    end if;
  else
    new.sold_to := null; new.sold_at := null;
  end if;
  return new;
end $$;

-- ── Conversations and messages ─────────────────────────────────────────────

create table public.conversations (
  id                   uuid primary key default gen_random_uuid(),
  listing_id           uuid not null references public.listings(id) on delete cascade,
  buyer_id             uuid not null references public.profiles(id) on delete cascade,
  seller_id            uuid not null references public.profiles(id) on delete cascade,
  created_at           timestamptz not null default now(),
  last_message_at      timestamptz,
  last_message_preview text,
  last_sender_id       uuid,
  buyer_last_read_at   timestamptz not null default now(),
  seller_last_read_at  timestamptz not null default '-infinity',
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);
create index conversations_buyer_idx  on public.conversations (buyer_id, last_message_at desc nulls last);
create index conversations_seller_idx on public.conversations (seller_id, last_message_at desc nulls last);

create trigger listings_guard_update before update on public.listings
  for each row execute function public.guard_listing_update();

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  body            text not null check (char_length(trim(body)) between 1 and 2000),
  created_at      timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create or replace function public.is_conversation_member(conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversations
                 where id = conv and auth.uid() in (buyer_id, seller_id))
$$;

-- Start (or reopen) the chat about a listing. Returns the conversation id.
create or replace function public.start_conversation(p_listing uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare l public.listings; conv uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = 'insufficient_privilege'; end if;
  select * into l from public.listings where id = p_listing;
  if l.id is null or l.status not in ('active', 'reserved') then
    raise exception 'This listing is no longer available.' using errcode = 'check_violation';
  end if;
  if l.seller_id = auth.uid() then
    raise exception 'This is your own listing.' using errcode = 'check_violation';
  end if;
  if public.is_banned(auth.uid()) then
    raise exception 'Your account is suspended.' using errcode = 'insufficient_privilege';
  end if;
  if public.blocked_between(auth.uid(), l.seller_id) then
    raise exception 'You cannot message this member.' using errcode = 'insufficient_privilege';
  end if;
  insert into public.conversations (listing_id, buyer_id, seller_id)
  values (l.id, auth.uid(), l.seller_id)
  on conflict (listing_id, buyer_id) do update set listing_id = excluded.listing_id
  returning id into conv;
  return conv;
end $$;

create or replace function public.mark_conversation_read(conv uuid) returns void
language sql security definer set search_path = public as $$
  update public.conversations set
    buyer_last_read_at  = case when buyer_id  = auth.uid() then now() else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = auth.uid() then now() else seller_last_read_at end
  where id = conv and auth.uid() in (buyer_id, seller_id);
$$;

-- Message rules: member, not banned, not blocked, 30 a minute.
create or replace function public.guard_message_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.conversations;
begin
  select * into c from public.conversations where id = new.conversation_id;
  if c.id is null or new.sender_id not in (c.buyer_id, c.seller_id) then
    raise exception 'Not your conversation.' using errcode = 'insufficient_privilege';
  end if;
  if public.is_banned(new.sender_id) then
    raise exception 'Your account is suspended.' using errcode = 'insufficient_privilege';
  end if;
  if public.blocked_between(c.buyer_id, c.seller_id) then
    raise exception 'You cannot message this member.' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are sending messages too fast. Wait a moment.' using errcode = 'check_violation';
  end if;
  new.body := trim(new.body);
  new.created_at := now();
  return new;
end $$;

create trigger messages_guard before insert on public.messages
  for each row execute function public.guard_message_insert();

-- ── Saved listings ─────────────────────────────────────────────────────────

create table public.saved_listings (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index saved_listings_listing_idx on public.saved_listings (listing_id);

-- ── Reviews ────────────────────────────────────────────────────────────────

create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  unique (listing_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);

-- A review is only allowed between the seller and the buyer of a sold listing.
create or replace function public.guard_review_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  select * into l from public.listings where id = new.listing_id;
  if l.status <> 'sold' or l.sold_to is null or not (
       (new.reviewer_id = l.seller_id and new.reviewee_id = l.sold_to) or
       (new.reviewer_id = l.sold_to   and new.reviewee_id = l.seller_id)) then
    raise exception 'You can review someone only after a deal between you is marked sold.'
      using errcode = 'check_violation';
  end if;
  new.created_at := now();
  return new;
end $$;

create trigger reviews_guard before insert on public.reviews
  for each row execute function public.guard_review_insert();

-- Ratings and counts shown on a profile.
create view public.profile_stats with (security_invoker = on) as
  select p.id,
         (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.reviewee_id = p.id) as rating,
         (select count(*) from public.reviews r where r.reviewee_id = p.id)::int                    as review_count,
         (select count(*) from public.listings l
            where l.status = 'sold' and (l.seller_id = p.id or l.sold_to = p.id))::int              as deals,
         (select count(*) from public.listings l
            where l.seller_id = p.id and l.status in ('active', 'reserved'))::int                  as active_listings
  from public.profiles p;

-- ── Reports ────────────────────────────────────────────────────────────────

create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid not null references public.profiles(id) on delete cascade,
  target_type      text not null check (target_type in ('listing', 'member', 'message')),
  listing_id       uuid references public.listings(id) on delete set null,
  member_id        uuid references public.profiles(id) on delete set null,
  message_id       uuid references public.messages(id) on delete set null,
  message_snapshot text,
  reason           text not null check (reason in ('scam', 'prohibited', 'offensive', 'harassment', 'spam', 'other')),
  details          text check (char_length(details) <= 1000),
  status           text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note  text check (char_length(resolution_note) <= 500),
  resolved_by      uuid references public.profiles(id) on delete set null,
  resolved_at      timestamptz,
  created_at       timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);

create or replace function public.guard_report_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  if (select count(*) from public.reports
      where reporter_id = new.reporter_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You have sent a lot of reports today. Our moderators will review them.'
      using errcode = 'check_violation';
  end if;
  new.status := 'open'; new.resolved_by := null; new.resolved_at := null;
  new.resolution_note := null; new.created_at := now();

  if new.target_type = 'message' then
    select * into m from public.messages where id = new.message_id;
    if m.id is null or not exists (select 1 from public.conversations c
         where c.id = m.conversation_id and new.reporter_id in (c.buyer_id, c.seller_id)) then
      raise exception 'You can only report messages from your own conversations.'
        using errcode = 'insufficient_privilege';
    end if;
    -- Moderators cannot read chats; they see the reported message only.
    new.message_snapshot := m.body;
    new.member_id := m.sender_id;
  elsif new.target_type = 'listing' then
    if new.listing_id is null then raise exception 'Missing listing.'; end if;
    select seller_id into new.member_id from public.listings where id = new.listing_id;
  elsif new.member_id is null then
    raise exception 'Missing member.';
  end if;
  return new;
end $$;

create trigger reports_guard before insert on public.reports
  for each row execute function public.guard_report_insert();

-- ── Notifications ──────────────────────────────────────────────────────────

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null check (type in ('message', 'saved', 'price_drop', 'review', 'report_update', 'moderation', 'sold')),
  title      text not null,
  body       text not null,
  data       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.push_tokens (
  token      text primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  platform   text check (platform in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

-- Internal: write a notification. Push delivery is added in 002 (Edge Function).
create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_data jsonb default '{}')
returns void language plpgsql security definer set search_path = public as $$
declare pref boolean := true;
begin
  select case p_type
           when 'message'    then notify_messages
           when 'saved'      then notify_saves
           when 'price_drop' then notify_price_drops
           else true end
    into pref from public.profiles where id = p_user;
  if coalesce(pref, false) then
    insert into public.notifications (user_id, type, title, body, data)
    values (p_user, p_type, left(p_title, 120), left(p_body, 240), coalesce(p_data, '{}'::jsonb));
  end if;
end $$;
revoke all on function public.notify(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- New message: update the conversation and notify the other person.
create or replace function public.after_message_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.conversations; other uuid; sender_name text; title text;
begin
  update public.conversations set
    last_message_at = new.created_at,
    last_message_preview = left(new.body, 140),
    last_sender_id = new.sender_id,
    buyer_last_read_at  = case when buyer_id  = new.sender_id then new.created_at else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = new.sender_id then new.created_at else seller_last_read_at end
  where id = new.conversation_id
  returning * into c;
  other := case when c.buyer_id = new.sender_id then c.seller_id else c.buyer_id end;
  select full_name into sender_name from public.profiles where id = new.sender_id;
  select l.title into title from public.listings l where l.id = c.listing_id;
  perform public.notify(other, 'message', sender_name || ' · ' || title, new.body,
    jsonb_build_object('conversation_id', c.id, 'listing_id', c.listing_id));
  return new;
end $$;

create trigger messages_after_insert after insert on public.messages
  for each row execute function public.after_message_insert();

-- Someone saved your listing.
create or replace function public.after_saved_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  select * into l from public.listings where id = new.listing_id;
  if l.seller_id <> new.user_id then
    perform public.notify(l.seller_id, 'saved', 'Someone saved your listing',
      l.title || ' was added to someone''s saved items.', jsonb_build_object('listing_id', l.id));
  end if;
  return new;
end $$;

create trigger saved_after_insert after insert on public.saved_listings
  for each row execute function public.after_saved_insert();

-- Price drop on a saved listing; buyer told when a deal is marked sold to them.
create or replace function public.after_listing_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if new.status in ('active', 'reserved') and new.price is not null and old.price is not null
     and new.price < old.price then
    for s in select user_id from public.saved_listings where listing_id = new.id and user_id <> new.seller_id loop
      perform public.notify(s.user_id, 'price_drop', 'Price drop: ' || new.title,
        'Now GH₵' || to_char(new.price, 'FM999G999D00') || ' (was GH₵' || to_char(old.price, 'FM999G999D00') || ').',
        jsonb_build_object('listing_id', new.id));
    end loop;
  end if;
  if new.status = 'sold' and new.sold_to is not null and new.sold_to is distinct from old.sold_to then
    perform public.notify(new.sold_to, 'sold', 'Deal done: ' || new.title,
      'The seller marked this as sold to you. Leave them a review.',
      jsonb_build_object('listing_id', new.id));
  end if;
  if new.status = 'hidden' and old.status <> 'hidden' then
    perform public.notify(new.seller_id, 'moderation', 'Your listing was removed',
      new.title || ' was hidden by a moderator' || coalesce(': ' || new.hidden_reason, '.'),
      jsonb_build_object('listing_id', new.id));
  end if;
  return new;
end $$;

create trigger listings_after_update after update on public.listings
  for each row execute function public.after_listing_update();

create or replace function public.after_review_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text;
begin
  select full_name into who from public.profiles where id = new.reviewer_id;
  perform public.notify(new.reviewee_id, 'review', 'New review: ' || new.rating || '★',
    who || coalesce(': ' || nullif(new.comment, ''), ' left you a review.'),
    jsonb_build_object('profile_id', new.reviewee_id));
  return new;
end $$;

create trigger reviews_after_insert after insert on public.reviews
  for each row execute function public.after_review_insert();

-- ── Small actions the app calls ────────────────────────────────────────────

create or replace function public.record_listing_view(p_listing uuid) returns void
language sql security definer set search_path = public as $$
  update public.listings set view_count = view_count + 1
  where id = p_listing and seller_id <> auth.uid() and status in ('active', 'reserved');
$$;

-- Move a listing back to the top of the feed, once a day.
create or replace function public.bump_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  select * into l from public.listings where id = p_listing and seller_id = auth.uid();
  if l.id is null or l.status not in ('active', 'reserved') then
    raise exception 'Only your own active listings can be bumped.' using errcode = 'insufficient_privilege';
  end if;
  if l.bumped_at > now() - interval '24 hours' then
    raise exception 'You can bump a listing once a day.' using errcode = 'check_violation';
  end if;
  perform set_config('campusmart.bump', p_listing::text, true);
  update public.listings set bumped_at = now() where id = p_listing;
  perform set_config('campusmart.bump', '', true);
end $$;

-- Members who messaged about my listing: the choices for "sold to".
create or replace function public.listing_buyers(p_listing uuid)
returns table (id uuid, full_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_url
  from public.conversations c join public.profiles p on p.id = c.buyer_id
  where c.listing_id = p_listing and c.seller_id = auth.uid()
  order by c.last_message_at desc nulls last;
$$;

-- Account deletion (required by the app stores). Cascades to everything they own.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ── Admin tools (school moderators) ───────────────────────────────────────

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Moderators only.' using errcode = 'insufficient_privilege';
  end if;
end $$;

create or replace function public.admin_set_listing_hidden(p_listing uuid, p_hidden boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.listings
     set status = case when p_hidden then 'hidden' else 'active' end,
         hidden_reason = case when p_hidden then left(p_reason, 200) end
   where id = p_listing;
end $$;

create or replace function public.admin_set_banned(p_member uuid, p_banned boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if p_member = auth.uid() then raise exception 'You cannot ban yourself.'; end if;
  update public.profiles set is_banned = p_banned,
         banned_reason = case when p_banned then left(p_reason, 200) end
   where id = p_member;
  if p_banned then
    update public.listings set status = 'hidden', hidden_reason = 'Account suspended'
     where seller_id = p_member and status in ('active', 'reserved');
  end if;
end $$;

create or replace function public.admin_resolve_report(p_report uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.reports;
begin
  perform public.require_admin();
  if p_status not in ('resolved', 'dismissed') then raise exception 'Bad status.'; end if;
  update public.reports set status = p_status, resolution_note = left(p_note, 500),
         resolved_by = auth.uid(), resolved_at = now()
   where id = p_report returning * into r;
  perform public.notify(r.reporter_id, 'report_update', 'Thanks for your report',
    case when p_status = 'resolved' then 'A moderator reviewed it and took action.'
         else 'A moderator reviewed it and found no rule was broken.' end,
    jsonb_build_object('report_id', r.id));
end $$;

create or replace function public.admin_set_admin(p_member uuid, p_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if p_member = auth.uid() and not p_admin then raise exception 'You cannot remove yourself.'; end if;
  update public.profiles set is_admin = p_admin where id = p_member;
end $$;

-- Campus figures for the moderator dashboard.
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'members',          (select count(*) from public.profiles),
    'students',         (select count(*) from public.profiles where member_type = 'student'),
    'staff',            (select count(*) from public.profiles where member_type = 'staff'),
    'new_members_7d',   (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_listings',  (select count(*) from public.listings where status in ('active', 'reserved')),
    'listings_7d',      (select count(*) from public.listings where created_at > now() - interval '7 days'),
    'deals',            (select count(*) from public.listings where status = 'sold'),
    'deals_value',      (select coalesce(sum(price), 0) from public.listings where status = 'sold'),
    'conversations',    (select count(*) from public.conversations where last_message_at is not null),
    'messages_7d',      (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'open_reports',     (select count(*) from public.reports where status = 'open'),
    'banned',           (select count(*) from public.profiles where is_banned),
    'by_category',      (select coalesce(jsonb_object_agg(category, n), '{}'::jsonb) from
                          (select category, count(*) n from public.listings
                            where status in ('active', 'reserved') group by category) x)
  );
end $$;

-- ── Row-level security ─────────────────────────────────────────────────────

alter table public.profiles       enable row level security;
alter table public.blocks         enable row level security;
alter table public.listings       enable row level security;
alter table public.conversations  enable row level security;
alter table public.messages       enable row level security;
alter table public.saved_listings enable row level security;
alter table public.reviews        enable row level security;
alter table public.reports        enable row level security;
alter table public.notifications  enable row level security;
alter table public.push_tokens    enable row level security;

-- Profiles: members see each other (except across a block); edit their own.
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or not public.blocked_between(auth.uid(), id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Blocks: your own list only.
create policy blocks_read on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy blocks_add on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy blocks_remove on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- Listings: visible unless hidden, from a banned seller, or across a block.
create policy listings_read on public.listings for select to authenticated using (
  seller_id = auth.uid() or public.is_admin() or (
    status <> 'hidden' and not public.is_banned(seller_id)
    and not public.blocked_between(auth.uid(), seller_id)));
create policy listings_insert on public.listings for insert to authenticated
  with check (seller_id = auth.uid() and not public.is_banned(auth.uid()));
create policy listings_update on public.listings for update to authenticated
  using (seller_id = auth.uid() and not public.is_banned(auth.uid()))
  with check (seller_id = auth.uid());
create policy listings_delete on public.listings for delete to authenticated
  using (seller_id = auth.uid() or public.is_admin());

-- Conversations and messages: only the two people in them.
create policy conversations_read on public.conversations for select to authenticated
  using (auth.uid() in (buyer_id, seller_id));
create policy messages_read on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));
create policy messages_send on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));

-- Saved: your own.
create policy saved_read on public.saved_listings for select to authenticated using (user_id = auth.uid());
create policy saved_add on public.saved_listings for insert to authenticated with check (user_id = auth.uid());
create policy saved_remove on public.saved_listings for delete to authenticated using (user_id = auth.uid());

-- Reviews: public to members; written only by the two sides of a sale (trigger).
create policy reviews_read on public.reviews for select to authenticated using (true);
create policy reviews_write on public.reviews for insert to authenticated
  with check (reviewer_id = auth.uid() and not public.is_banned(auth.uid()));

-- Reports: send your own; moderators read them all.
create policy reports_read on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
create policy reports_send on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

-- Notifications: your own; you may only mark them read.
create policy notifications_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy push_tokens_own on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Column-level limits: members can change only these on notifications.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
-- Nobody writes these tables directly; triggers and functions do.
revoke insert, update, delete on public.conversations from anon, authenticated;
revoke update, delete on public.messages from anon, authenticated;
revoke all on public.profiles, public.listings, public.conversations, public.messages,
  public.saved_listings, public.reviews, public.reports, public.notifications,
  public.push_tokens, public.blocks from anon;
revoke all on public.profile_stats from anon;

-- ── Live updates ───────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.messages, public.conversations, public.notifications;

-- ── Photo storage ──────────────────────────────────────────────────────────
-- Paths are "<user id>/<file>". Public to read (listing photos and avatars),
-- writable only inside your own folder; images only, 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars',        'avatars',        true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy photos_upload on storage.objects for insert to authenticated
  with check (bucket_id in ('listing-photos', 'avatars')
              and (storage.foldername(name))[1] = auth.uid()::text
              and not public.is_banned(auth.uid()));
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
