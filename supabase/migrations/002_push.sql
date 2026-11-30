-- Push delivery: every new row in public.notifications is handed to the `push`
-- Edge Function, which sends it to the member's phones through Expo.
--
-- One-time setup on the Supabase project (SQL editor), after deploying the function:
--   create extension if not exists pg_net with schema extensions;
--   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/push', 'push_url');
--   select vault.create_secret('<a long random string>', 'push_secret');
-- and set the same string as the function's PUSH_SECRET:
--   supabase secrets set PUSH_SECRET=<the same string>
-- Until then (and in local tests) notifications still appear in the app; only the push is skipped.

create or replace function public.push_notification() returns trigger
language plpgsql security definer set search_path = public as $$
declare url text; secret text;
begin
  if to_regproc('net.http_post') is null or to_regclass('vault.decrypted_secrets') is null then
    return new;
  end if;
  execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'push_url'$q$ into url;
  execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'push_secret'$q$ into secret;
  if url is null or secret is null then return new; end if;
  execute $q$select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)$q$
    using url,
          jsonb_build_object('record', to_jsonb(new)),
          jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret);
  return new;
exception when others then
  -- Never let a push problem block the action that caused it.
  return new;
end $$;

drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_notification();
