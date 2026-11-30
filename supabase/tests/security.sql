-- Passify Market security rules. Runs in one transaction and rolls back.
-- Members: A = Ama (student), B = Kofi (student), C = Esi (staff, moderator), D = Yaw (student)
begin;

create or replace function pg_temp.as_member(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

-- Expect a statement to fail; returns the error text.
create or replace function pg_temp.must_fail(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  raise exception 'FAIL: % (statement succeeded)', label;
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  return sqlerrm;
end $$;

create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if;
end $$;

grant execute on all functions in schema pg_temp to authenticated;

-- ── Sign-up gate (as the auth service) ─────────────────────────────────────
do $$
declare err text;
begin
  err := pg_temp.must_fail($q$insert into auth.users (id, email) values (gen_random_uuid(), 'someone@gmail.com')$q$,
                           'a gmail address signed up');
  perform pg_temp.ok(err like '%school email%', 'sign-up error explains the school email rule');
  err := pg_temp.must_fail($q$insert into auth.users (id, email) values (gen_random_uuid(), 'x@lancaster.edu.gh.evil.com')$q$,
                           'a look-alike domain signed up');

  insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000000a', 'ama.mensah@student.lancaster.edu.gh', '{"full_name":"Ama Mensah"}'),
    ('00000000-0000-0000-0000-00000000000b', 'kofi.boateng@student.lancaster.edu.gh', '{"full_name":"Kofi Boateng"}'),
    ('00000000-0000-0000-0000-00000000000c', 'e.owusu@lancaster.edu.gh', '{"full_name":"Esi Owusu"}'),
    ('00000000-0000-0000-0000-00000000000d', 'Yaw.Darko@Student.Lancaster.edu.gh', '{}');

  perform pg_temp.ok((select member_type from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'student',
                     'student address gives a student profile');
  perform pg_temp.ok((select member_type from public.profiles where id = '00000000-0000-0000-0000-00000000000c') = 'staff',
                     'staff address gives a staff profile');
  perform pg_temp.ok((select full_name from public.profiles where id = '00000000-0000-0000-0000-00000000000d') = 'Yaw.Darko',
                     'missing name falls back to the email name');
  update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-00000000000c';
end $$;

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

set local role authenticated;

-- ── Profiles ───────────────────────────────────────────────────────────────
do $$
begin
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  update public.profiles set is_admin = true, is_banned = false, member_type = 'staff', bio = 'Level 200 CS'
   where id = '00000000-0000-0000-0000-00000000000a';
  perform pg_temp.ok((select not is_admin and member_type = 'student' and bio = 'Level 200 CS'
                      from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
                     'member could make themselves admin or staff (or could not edit bio)');
  update public.profiles set bio = 'hacked' where id = '00000000-0000-0000-0000-00000000000b';
  perform pg_temp.ok((select bio is null from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
                     'member edited someone else''s profile');
end $$;

-- ── Listings ───────────────────────────────────────────────────────────────
do $$
declare l uuid; err text; n int;
begin
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  insert into public.listings (seller_id, title, category, price, condition, status, view_count)
  values ('00000000-0000-0000-0000-00000000000a', 'Calculus textbook', 'textbooks', 120, 'good', 'sold', 999)
  returning id into l;
  insert into ids values ('book', l);
  perform pg_temp.ok((select status = 'active' and view_count = 0 from public.listings where id = l),
                     'new listing could start sold or with fake views');

  err := pg_temp.must_fail(format($q$insert into public.listings (seller_id, title, category, price)
           values (%L, 'Fake', 'other', 10)$q$, '00000000-0000-0000-0000-00000000000b'),
           'posted a listing as someone else');
  err := pg_temp.must_fail($q$insert into public.listings (seller_id, title, category)
           values ('00000000-0000-0000-0000-00000000000a', 'No price', 'other')$q$,
           'an offer without a price was accepted');
  insert into public.listings (seller_id, kind, title, category)
  values ('00000000-0000-0000-0000-00000000000a', 'wanted', 'Looking for a desk lamp', 'other');

  err := pg_temp.must_fail(format($q$update public.listings set status = 'hidden' where id = %L$q$, l),
                           'owner hid their own listing as if they were a moderator');

  -- Kofi cannot edit or delete Ama's listing
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000b');
  update public.listings set price = 1 where id = l;
  delete from public.listings where id = l;
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  perform pg_temp.ok((select price = 120 from public.listings where id = l),
                     'another member changed or deleted the listing');

  -- Rate limit: 10 a day (2 posted already)
  for n in 1..8 loop
    insert into public.listings (seller_id, title, category, price)
    values ('00000000-0000-0000-0000-00000000000a', 'Item ' || n, 'other', 5);
  end loop;
  err := pg_temp.must_fail($q$insert into public.listings (seller_id, title, category, price)
           values ('00000000-0000-0000-0000-00000000000a', 'Eleventh', 'other', 5)$q$,
           'posted more than 10 listings in a day');
  perform pg_temp.ok(err like '%10 listings a day%', 'rate-limit message');
  delete from public.listings where seller_id = '00000000-0000-0000-0000-00000000000a' and title like 'Item %';

  -- Bump only once a day
  err := pg_temp.must_fail(format($q$select public.bump_listing(%L)$q$, l),
                           'bumped a listing posted minutes ago');
  update public.listings set bumped_at = now() + interval '1 day' where id = l;
  perform pg_temp.ok((select bumped_at <= now() from public.listings where id = l),
                     'owner moved bumped_at directly');
end $$;

-- ── Chat ───────────────────────────────────────────────────────────────────
do $$
declare l uuid; conv uuid; err text;
begin
  select id into l from ids where k = 'book';

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000b');
  conv := public.start_conversation(l);
  insert into ids values ('conv', conv);
  perform pg_temp.ok(public.start_conversation(l) = conv, 'second start opened a duplicate chat');
  insert into public.messages (conversation_id, sender_id, body) values (conv, '00000000-0000-0000-0000-00000000000b', 'Is it still available?');
  err := pg_temp.must_fail(format($q$insert into public.messages (conversation_id, sender_id, body)
           values (%L, '00000000-0000-0000-0000-00000000000a', 'spoofed')$q$, conv),
           'sent a message as the other person');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  err := pg_temp.must_fail(format($q$select public.start_conversation(%L)$q$, l), 'messaged own listing');
  perform pg_temp.ok((select count(*) = 1 from public.notifications where type = 'message'),
                     'seller did not get a message notification');
  insert into public.messages (conversation_id, sender_id, body) values (conv, '00000000-0000-0000-0000-00000000000a', 'Yes! Meet at the library?');

  -- Yaw (outsider) and Esi (moderator) cannot read the chat
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  perform pg_temp.ok((select count(*) = 0 from public.messages), 'an outsider read the messages');
  perform pg_temp.ok((select count(*) = 0 from public.conversations), 'an outsider saw the conversation');
  err := pg_temp.must_fail(format($q$insert into public.messages (conversation_id, sender_id, body)
           values (%L, '00000000-0000-0000-0000-00000000000d', 'hi')$q$, conv),
           'an outsider posted into the chat');
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000c');
  perform pg_temp.ok((select count(*) = 0 from public.messages), 'a moderator read private messages');
end $$;

-- ── Sale and reviews ───────────────────────────────────────────────────────
do $$
declare l uuid; err text;
begin
  select id into l from ids where k = 'book';

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000b');
  err := pg_temp.must_fail(format($q$insert into public.reviews (listing_id, reviewer_id, reviewee_id, rating)
           values (%L, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 5)$q$, l),
           'reviewed before the sale');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  err := pg_temp.must_fail(format($q$update public.listings set status = 'sold', sold_to = '00000000-0000-0000-0000-00000000000d' where id = %L$q$, l),
                           'marked sold to someone who never messaged');
  update public.listings set status = 'sold', sold_to = '00000000-0000-0000-0000-00000000000b' where id = l;

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000b');
  perform pg_temp.ok((select count(*) = 1 from public.notifications where type = 'sold'), 'buyer was not told about the sale');
  insert into public.reviews (listing_id, reviewer_id, reviewee_id, rating, comment)
  values (l, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 5, 'Smooth deal');
  err := pg_temp.must_fail(format($q$insert into public.reviews (listing_id, reviewer_id, reviewee_id, rating)
           values (%L, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 1)$q$, l),
           'reviewed the same deal twice');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  err := pg_temp.must_fail(format($q$insert into public.reviews (listing_id, reviewer_id, reviewee_id, rating)
           values (%L, '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a', 1)$q$, l),
           'an outsider reviewed a deal they were not part of');
  perform pg_temp.ok((select rating = 5 and review_count = 1 and deals = 1 from public.profile_stats
                      where id = '00000000-0000-0000-0000-00000000000a'), 'profile stats are wrong');
end $$;

-- ── Saved items and price drops ────────────────────────────────────────────
do $$
declare lamp uuid;
begin
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  insert into public.listings (seller_id, title, category, price, condition)
  values ('00000000-0000-0000-0000-00000000000a', 'Desk fan', 'electronics', 150, 'like_new')
  returning id into lamp;
  insert into ids values ('fan', lamp);

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  insert into public.saved_listings (user_id, listing_id) values ('00000000-0000-0000-0000-00000000000d', lamp);

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  perform pg_temp.ok((select count(*) = 0 from public.saved_listings), 'seller could see who saved items');
  update public.listings set price = 120 where id = lamp;

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  perform pg_temp.ok((select count(*) = 1 from public.notifications where type = 'price_drop'),
                     'saver was not told about the price drop');
end $$;

-- ── Blocks ─────────────────────────────────────────────────────────────────
do $$
declare fan uuid; err text;
begin
  select id into fan from ids where k = 'fan';
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a');
  perform pg_temp.ok((select count(*) = 0 from public.listings where seller_id = '00000000-0000-0000-0000-00000000000a'),
                     'blocked member''s listings still visible');
  err := pg_temp.must_fail(format($q$select public.start_conversation(%L)$q$, fan), 'messaged a blocked member');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  perform pg_temp.ok((select count(*) = 0 from public.profiles where id = '00000000-0000-0000-0000-00000000000d'),
                     'the blocked member can still see the blocker');
  perform pg_temp.ok((select count(*) = 0 from public.blocks), 'blocked member can see who blocked them');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  delete from public.blocks where blocker_id = '00000000-0000-0000-0000-00000000000d';
end $$;

-- ── Reports and moderation ─────────────────────────────────────────────────
do $$
declare fan uuid; msg uuid; rep uuid; err text; stats jsonb;
begin
  select id into fan from ids where k = 'fan';

  -- Kofi reports Ama's message from their own chat; the moderator sees only that message
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000b');
  select m.id into msg from public.messages m where m.sender_id = '00000000-0000-0000-0000-00000000000a' limit 1;
  insert into public.reports (reporter_id, target_type, message_id, reason)
  values ('00000000-0000-0000-0000-00000000000b', 'message', msg, 'harassment');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  err := pg_temp.must_fail(format($q$insert into public.reports (reporter_id, target_type, message_id, reason)
           values ('00000000-0000-0000-0000-00000000000d', 'message', %L, 'spam')$q$, msg),
           'reported a message from someone else''s chat');
  insert into public.reports (reporter_id, target_type, listing_id, reason, details)
  values ('00000000-0000-0000-0000-00000000000d', 'listing', fan, 'scam', 'Asked me to pay first')
  returning id into rep;
  perform pg_temp.ok((select count(*) = 1 from public.reports), 'reporter sees other people''s reports');
  err := pg_temp.must_fail(format($q$select public.admin_set_listing_hidden(%L, true, 'x')$q$, fan),
                           'a normal member used a moderator tool');
  err := pg_temp.must_fail($q$select public.admin_stats()$q$, 'a normal member read admin stats');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000c');
  perform pg_temp.ok((select count(*) = 2 from public.reports), 'moderator cannot see all reports');
  perform pg_temp.ok((select message_snapshot = 'Yes! Meet at the library?' from public.reports where target_type = 'message'),
                     'reported message was not copied for the moderator');
  perform public.admin_set_listing_hidden(fan, true, 'Scam report');
  perform public.admin_resolve_report(rep, 'resolved', 'Listing removed');
  stats := public.admin_stats();
  perform pg_temp.ok((stats->>'members')::int = 4 and (stats->>'deals')::int = 1 and (stats->>'open_reports')::int = 1,
                     'admin stats are wrong: ' || stats::text);

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  perform pg_temp.ok((select count(*) = 0 from public.listings where id = fan), 'hidden listing still visible');
  perform pg_temp.ok((select count(*) = 1 from public.notifications where type = 'report_update'),
                     'reporter was not told the outcome');

  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000a');
  perform pg_temp.ok((select status = 'hidden' from public.listings where id = fan), 'owner cannot see their hidden listing');
  err := pg_temp.must_fail(format($q$update public.listings set status = 'active' where id = %L$q$, fan),
                           'owner un-hid a moderated listing');

  -- Ban Yaw: he can no longer post or message
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000c');
  perform public.admin_set_banned('00000000-0000-0000-0000-00000000000d', true, 'Spam');
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000d');
  err := pg_temp.must_fail($q$insert into public.listings (seller_id, title, category, price)
           values ('00000000-0000-0000-0000-00000000000d', 'Banned post', 'other', 1)$q$,
           'a banned member posted');
end $$;

-- ── Anonymous visitors see nothing ─────────────────────────────────────────
reset role;
set local role anon;
do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  begin
    select count(*) into n from public.listings;
    if n > 0 then raise exception 'FAIL: anonymous visitor read listings'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.profiles;
    if n > 0 then raise exception 'FAIL: anonymous visitor read profiles'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── Account deletion ───────────────────────────────────────────────────────
reset role;
set local role authenticated;
do $$
begin
  perform pg_temp.as_member('00000000-0000-0000-0000-00000000000b');
  perform public.delete_my_account();
end $$;
reset role;
do $$
begin
  perform pg_temp.ok((select count(*) = 0 from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
                     'deleted account still has a profile');
  perform pg_temp.ok((select count(*) = 0 from public.reviews where reviewer_id = '00000000-0000-0000-0000-00000000000b'),
                     'deleted account''s reviews remain');
end $$;

select 'security: all checks passed' as result;
rollback;
