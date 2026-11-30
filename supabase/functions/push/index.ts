// Sends one Passify Market notification to every phone the member is signed in on,
// through Expo's push service. Called by the notifications_push trigger (002_push.sql).
// Deploy: supabase functions deploy push --no-verify-jwt
// Secret: supabase secrets set PUSH_SECRET=<same value as vault 'push_secret'>
import { createClient } from 'npm:@supabase/supabase-js@2';

type Notification = {
  id: string; user_id: string; type: string; title: string; body: string; data: Record<string, string>;
};

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('PUSH_SECRET');
  if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('Forbidden', { status: 403 });

  const { record } = (await req.json()) as { record: Notification };
  if (!record?.user_id) return new Response('Bad request', { status: 400 });

  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', record.user_id);
  if (!tokens?.length) return Response.json({ sent: 0 });

  // Badge = unread chats + unread notifications, so the app icon matches the app.
  const { count } = await admin.from('notifications').select('id', { count: 'exact', head: true })
    .eq('user_id', record.user_id).is('read_at', null);

  const messages = tokens.map(({ token }) => ({
    to: token,
    title: record.title,
    body: record.body,
    data: { ...record.data, notification_id: record.id, type: record.type },
    sound: 'default',
    badge: count ?? undefined,
    channelId: 'default',
    priority: 'high',
  }));

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  const out = await res.json().catch(() => ({}));

  // Forget tokens for phones that uninstalled the app or signed out.
  const dead: string[] = [];
  (out?.data ?? []).forEach((r: { status: string; details?: { error?: string } }, i: number) => {
    if (r.status === 'error' && r.details?.error === 'DeviceNotRegistered') dead.push(messages[i]!.to);
  });
  if (dead.length) await admin.from('push_tokens').delete().in('token', dead);

  return Response.json({ sent: messages.length - dead.length, removed: dead.length });
});
