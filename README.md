# OmniConnect

A multi-tenant social inbox: Facebook Pages & Messenger, Instagram Professional (comments + Direct) and WhatsApp Business Cloud API in one place. Built on **React 19 + TypeScript** with **Supabase** (Auth, PostgreSQL + Row-Level Security, Realtime, Vault, Edge Functions).

Technical assessment build for Creativex (ref CXT-HR-TA-2026-01). The written proposal is in [TECHNICAL_PROPOSAL.md](TECHNICAL_PROPOSAL.md).

## Reviewer quick start

| | |
|---|---|
| Live URL | `<paste Vercel URL after deploy>` |
| Demo video (FB, IG, WhatsApp login flows) | `<paste link>` |
| Reviewer account | `<email>` / `<password>` (admin of a seeded workspace) |

> Meta apps in **Development Mode** only allow app admins / testers / developers to complete Facebook, Instagram and WhatsApp authorization. If your Facebook account isn't added as a tester, use the reviewer email login above for the app, and see the demo video for the Meta dialogs.

**What to try (about 5 minutes)**
1. Sign in (email, or *Continue with Facebook*: identity only, no Page access).
2. **Channels**: *Connect with Facebook* → Meta dialog → **confirm which Pages** → connected. Repeat for Instagram. WhatsApp: *Connect WhatsApp via Meta* (Embedded Signup) or the **Sandbox test number** tab.
3. **Inbox**: new comments/DMs arrive in real time; open one, watch the **24-hour window** chip, reply (a confirmation dialog appears first).
4. **Activity log** (admin): every webhook delivery with signature/outcome.
5. **Team**: roles (Admin / Marketing / Support agent / Analyst) enforced by RLS.

## Architecture in one paragraph

The SPA talks to Postgres directly for **read-only, RLS-scoped** queries and to Edge Functions for everything privileged. Channel OAuth is a server flow: `oauth-start` stores a hashed single-use `state`; `oauth-callback` consumes it, exchanges code → short → long-lived token, discovers Pages / IG accounts; the admin confirms the selection in the UI; `confirm-assets` stores the **Page token in Supabase Vault** and subscribes webhooks. `meta-webhook` verifies `x-hub-signature-256` over the **raw body**, de-duplicates, and ingests with a database unique key `(account_id, external_message_id)`. `send-reply` enforces role, the 24-hour window and an `operation_id` lock, and marks ambiguous outcomes `uncertain` instead of retrying. Full diagrams and rationale: [TECHNICAL_PROPOSAL.md](TECHNICAL_PROPOSAL.md).

```
src/
  pages/<page>/            one folder per screen: <Page>.tsx + components/ + hooks/ (+ utils/) + index.ts
    login · onboarding · channels · select-assets · inbox · team · activity · legal
  components/
    ui/                    micro primitives: Button, Card, Input, Select, Badge, Modal, Skeleton, ...
    common/                shared pieces: ChannelIcon, Logo, InitialsAvatar, PageHeader
    layout/                AppShell, SidebarNav, WorkspaceSwitcher, UserPanel, MobileDrawer
  hooks/                   reusable hooks: useSession, usePermissions, useAccounts, useConversations,
                           useMessages, useRealtimeInvalidation, useNow, useTheme, ...
  services/                all Supabase / Edge Function calls (components never talk to the backend directly)
  types/                   one type file per concern (account, conversation, message, ...)
  constants/               labels, permission matrix, Meta scope descriptions
  context/                 SessionProvider (auth session + active workspace + role)
  lib/                     small utilities: cn, time, text, queryKeys, permissions, api, fbSdk, supabase
supabase/migrations/       0001 schema · 0002 RLS + grants · 0003 RPCs (ingest, claim_send, vault wrappers)
supabase/functions/        one folder per endpoint (index.ts = orchestration only)
  _shared/                 http, auth, db, graph, crypto, window, outbound, webhook-parse/ingest/log, sync, accounts
tests/                     RLS + idempotency (real migrations in PGlite), pure logic, frontend helpers
scripts/check-secrets.mjs  fails CI if a secret-shaped string reaches the bundle
```

## Security properties (and where they're tested)

- RLS on **every** table; clients get `SELECT` only; `channel_credentials` is unreadable even by admins (`tests/rls.test.ts`).
- Tokens only in **Vault**, decrypted only by `service_role` functions; never in the browser, `localStorage`, or a client-readable table.
- No `VITE_*` secret: only the Supabase publishable key, public Meta app id and config id are in the bundle (`npm run check:secrets`).
- OAuth `state`: 256-bit random, stored as SHA-256, 10-minute expiry, consumed with `DELETE … RETURNING` (replay → rejected).
- Webhook: raw-body HMAC-SHA256, constant-time compare, size cap, two-layer dedupe.
- Sends: confirm dialog → `operation_id` → server lock → `uncertain` on ambiguity → admin reconciliation.
- Rate limiting: per-user limits on send, sync, OAuth and connect endpoints (atomic counter, HTTP 429 + `Retry-After`), plus per-IP shedding of forged webhook requests (`supabase/functions/_shared/limits.ts`).
- No unofficial WhatsApp libraries and no simulated OAuth: every connect button opens Meta's real dialog or calls the official Graph API.

## Setup

Prerequisites: Node 22, a Supabase project, a Meta developer app, a Vercel account. CLI tools: `supabase`, optionally `deno` (type-checks functions).

### 1. Supabase
```sh
supabase login
supabase link --project-ref <ref>
supabase db push                                   # applies supabase/migrations/*
cp supabase/.env.example supabase/.env             # fill in (git-ignored)
supabase secrets set --env-file supabase/.env
supabase functions deploy --no-verify-jwt          # auth is enforced inside each function
```
Vault is enabled by default on new projects (`select * from vault.secrets` should work in the SQL editor; otherwise `create extension supabase_vault`).
In **Authentication → Providers → Facebook**, enable it with your Meta App ID/secret. In **Authentication → URL Configuration**, set the Site URL to your Vercel URL and add it to the redirect allow-list.

### 2. Meta developer app (Development Mode is fine)
- Add products: **Facebook Login** (or *Facebook Login for Business*), **Messenger**, **Instagram**, **WhatsApp**.
- *Valid OAuth redirect URIs*:
  - `https://<ref>.supabase.co/auth/v1/callback` (app sign-in)
  - `https://<ref>.supabase.co/functions/v1/oauth-callback` (channel connect)
- *Allowed domains for the JavaScript SDK*: your Vercel domain.
- *Webhooks*: callback `https://<ref>.supabase.co/functions/v1/meta-webhook`, verify token = `META_VERIFY_TOKEN`. Subscribe `page` (messages, feed), `instagram` (messages, comments), `whatsapp_business_account` (messages).
- *Settings → Basic*: Privacy Policy URL `…/privacy`, Terms `…/terms`, Data deletion callback `https://<ref>.supabase.co/functions/v1/data-deletion`.
- *WhatsApp → Embedded Signup*: create a Configuration → put its id in `VITE_META_WA_CONFIG_ID`.
- If your app can only use *Facebook Login for Business*, create Configurations and set `META_LOGIN_CONFIG_ID_FACEBOOK` / `_INSTAGRAM` (the function then sends `config_id` instead of `scope`).
- Add your test accounts under *App roles*, and link a test Facebook Page to an Instagram Professional account.
- WhatsApp sandbox: copy the test number's **WABA ID** and **Phone Number ID**; put the API-Setup token in `META_WA_SYSTEM_TOKEN` (server secret).

### 3. Frontend
```sh
cp .env.example .env.local        # only public values; see comments inside
npm ci
npm run dev                       # http://localhost:5173
```
Deploy to Vercel: import the repo, framework *Vite*, set the `VITE_*` variables from `.env.example`. `vercel.json` provides the SPA rewrite and security headers. Then set `APP_URL` / `APP_ORIGIN` in Supabase secrets to the Vercel URL and re-run `supabase secrets set`.

## Commands

```sh
npm run dev           # local dev server
npm run build         # type-check + production build
npm test              # RLS/idempotency (PGlite) + pure logic: 56 tests
npm run check:edge    # deno type-check of every Edge Function
npm run format        # Prettier + ESLint spacing rules (blank line before return, etc.)
npm run lint          # ESLint
npm run check         # format check + lint + build + tests + bundle secret scan
```

## Limitations

See section 7 of the proposal. In short: Meta-dependent flows require a real Meta app to exercise; history sync covers top-level comments and recent DMs; no WhatsApp template sending; media shown as placeholders.
