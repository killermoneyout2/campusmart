# Passify Market

The marketplace for Lancaster University Ghana. Students and staff buy and sell
textbooks, notes, electronics, clothes, rooms and services, chat in the app, and
meet on campus to pay by MoMo or cash. One Expo codebase builds the Android app,
the iPhone app and the website (market.passify.site).

Run by TTR Foundry, built by Africode Studios.

## What's in it

| | |
|---|---|
| Sign-up | School email only (`@student.lancaster.edu.gh`, `@lancaster.edu.gh`), enforced in the database; 6-digit email code |
| Marketplace | Offers and "wanted" posts, 9 categories, up to 5 photos (compressed on the phone), search, filters, saved items, bump once a day |
| Chat | One conversation per buyer and listing, live, unread counts, quick replies |
| Trust | Reviews only after a sale, profiles with rating and deals, report and block, safety tips, community rules |
| Moderation | `/admin` for school moderators: campus figures, reports queue, hide listings, suspend members. Moderators can't read chats; a reported message is copied into the report |
| Notifications | In-app list and push (new message, saved item, price drop, review, sale, report outcome) |
| Account | Edit profile, light/dark theme, notification settings, blocked list, delete account |

## Layout

| Path | What |
|---|---|
| `app/` | Screens (expo-router). `(auth)` sign-up flow, `(tabs)` Home · Search · Sell · Inbox · Me |
| `components/` | `ui.tsx` design-system pieces, `ListingCard`, `ListingForm`, … |
| `lib/` | `theme.ts` tokens, `api.ts` queries, `photos.ts`, `catalog.ts` categories and formatting |
| `supabase/migrations/` | The whole backend: tables, rules, triggers, admin functions, push trigger |
| `supabase/functions/push/` | Sends notifications through Expo push |
| `supabase/tests/` | `run_local.sh` applies the migrations to plain Postgres and runs `security.sql` |
| `scripts/make-assets.js` | Generates the icon, splash, favicon and logo from one SVG |

## Run it

```bash
cp .env.example .env        # Supabase URL and publishable key
npm install
npm run web                 # website at http://localhost:8081
npx expo start              # phone, with Expo Go or a dev build
npm run typecheck
npm run test:db             # needs a local PostgreSQL (PG* env vars)
```

## Set up a Supabase project

1. Create the project (region: EU; this one is in Ireland).
2. SQL editor: run `supabase/migrations/001_core.sql`, then `002_push.sql`.
3. Authentication → Sign In / Providers → Email: keep "Confirm email" on.
   Email templates → "Confirm signup" and "Reset password": use `{{ .Token }}` (the 6-digit code), not the link.
4. Authentication → SMTP: connect a real sender (e.g. Resend). Supabase's built-in email only
   reaches members of the project team.
5. Make the first moderator in the SQL editor:
   `update public.profiles set is_admin = true where id = (select id from auth.users where email = '…');`
6. Push: deploy `supabase/functions/push` and add the two vault secrets described at the top of `002_push.sql`.

## Build the apps

`eas build --profile preview --platform android` gives an installable APK for demos;
`--profile production` gives the Play Store bundle. Set the EAS project id in `app.json`
(`extra.eas.projectId`) for push notifications to work.
