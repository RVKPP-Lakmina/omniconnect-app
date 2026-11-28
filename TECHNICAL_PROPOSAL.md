# OmniConnect: Technical Proposal

Ref: CXT-HR-TA-2026-01 · Direct social login (Facebook, Instagram, WhatsApp Business Cloud API) on Supabase, with a 3-month plan to port to the Firebase production stack.

This document describes what the working prototype in this repository does today (sections 1-4), what is needed to take it through Meta review (section 5), and how I would carry it into your Firebase codebase (section 6). Section 7 lists known gaps so nothing here over-claims.

---

## 1. System architecture & data flow

```mermaid
flowchart LR
  subgraph Browser["Browser: React 19 + TypeScript SPA (Vercel)"]
    UI["UI + TanStack Query"]
    FBSDK["Facebook JS SDK<br/>(public app id only)"]
  end

  subgraph Supabase
    AUTH["Supabase Auth<br/>email/password + Facebook (identity scopes)"]
    PG[("PostgreSQL<br/>RLS on every table")]
    RT["Realtime<br/>(RLS-filtered)"]
    VAULT[("Vault<br/>encrypted tokens")]
    subgraph EF["Edge Functions (Deno, service_role)"]
      OS["oauth-start"]
      OC["oauth-callback"]
      CA["get-selection / confirm-assets"]
      WS["whatsapp-signup / whatsapp-sandbox"]
      WH["meta-webhook"]
      SR["send-reply"]
      SY["sync-channel"]
      DD["data-deletion"]
    end
  end

  subgraph Meta
    GR["Graph API"]
    WA["WhatsApp Cloud API"]
    OA["OAuth dialog / Embedded Signup"]
  end

  UI -- "JWT, anon key, RLS-scoped SELECT" --> PG
  UI <-- "postgres_changes" --> RT
  UI -- "sign in" --> AUTH
  UI -- "invoke (JWT)" --> OS & CA & WS & SR & SY
  FBSDK -- "FB.login → code" --> OA
  OA -- "redirect ?code&state" --> OC
  EF -- "service_role" --> PG
  EF -- "store/read via SECURITY DEFINER RPC" --> VAULT
  EF -- "Bearer token" --> GR & WA
  GR & WA -- "signed webhooks (HMAC)" --> WH
  WH --> PG
  PG --> RT
```

**Boundaries that matter**

| Layer | Holds | Never holds |
|---|---|---|
| Browser | Supabase publishable key, public Meta app id / config id, user session | Page / WhatsApp tokens, app secret, verify token, service_role key |
| Postgres tables readable by clients | Workspaces, members, account *descriptions*, conversations, messages | Any credential (tokens are not in these tables at all) |
| Vault + `channel_credentials` | Encrypted channel tokens | Reachable only through `service_role`-only functions |
| Edge Functions | All Meta calls, code exchange, webhook verification, send locking | Nothing persisted in memory between requests |

**Two separate authorizations.** *User application login* (Supabase Auth, optionally "Continue with Facebook" with `email,public_profile` only) identifies a person to OmniConnect. *Business channel OAuth* (inside a workspace, by an admin) grants OmniConnect access to a Page / IG account / WABA. They use different code paths, different scopes, and different tables (`auth.users` vs `connected_accounts` + `channel_credentials`). A Facebook login never implies channel access, and connecting a Page never creates an app session.

**Inbound path.** Meta → `meta-webhook` (HMAC check) → `webhook_events` (dedupe) → `ingest_message` RPC (unique-key insert) → Realtime → inbox. A `sync-channel` backfill covers history and Development Mode gaps.

**Outbound path.** UI confirm dialog → `send-reply` (role, 24h window, lock) → Graph → `ingest_message` + `finish_send`.

---

## 2. Direct login sequence flows

### 2.1 Facebook Page OAuth

```mermaid
sequenceDiagram
  autonumber
  actor Admin
  participant SPA
  participant OS as oauth-start
  participant FB as Meta OAuth dialog
  participant OC as oauth-callback
  participant G as Graph API
  participant DB as Postgres + Vault
  participant CA as confirm-assets

  Admin->>SPA: Click "Connect with Facebook"
  SPA->>OS: invoke(workspaceId, platform) + JWT
  OS->>OS: requireMember(admin)
  OS->>DB: insert oauth_states(sha256(state), user, workspace, exp=+10m)
  OS-->>SPA: dialog URL (client_id, redirect_uri, scope, state)
  SPA->>FB: full-page redirect
  Admin->>FB: Approve permissions, choose Pages
  FB->>OC: 303 redirect ?code & state
  OC->>DB: consume_oauth_state(sha256(state))  (DELETE…RETURNING)
  Note over OC,DB: Replay, expiry or unknown state → rejected
  OC->>G: code → short-lived user token (client_secret, server-side)
  OC->>G: fb_exchange_token → long-lived user token (~60 days)
  OC->>G: GET /me/permissions → granted vs declined
  OC->>G: GET /me/accounts (Pages + instagram_business_account)
  OC->>DB: Vault ← user token; pending_asset_selections ← names/ids only
  OC-->>SPA: redirect /channels/select?selection=id
  SPA->>CA: get-selection → list Pages (no tokens)
  Admin->>SPA: Tick the Pages to connect, confirm
  SPA->>CA: confirm-assets(selectionId, assetIds)
  CA->>G: GET /{page}?fields=access_token (Page token)
  CA->>G: POST /{page}/subscribed_apps (messages, feed)
  CA->>DB: Vault ← Page token; connected_accounts + channel_credentials
  CA->>DB: delete user token secret + selection
  CA-->>SPA: connected (initial sync runs best-effort)
```

**Token lifecycle & recovery**

| Token | Lifetime | Where | Handling |
|---|---|---|---|
| Authorization `code` | single use, minutes | in flight only | exchanged immediately |
| Short-lived user token | ~1-2 h | memory only | exchanged for long-lived in the same request |
| Long-lived user token | ~60 days | Vault, **deleted after Page selection** | not retained after connect |
| Page access token (from long-lived user token) | does not expire unless the user changes password / removes the app / revokes permissions | Vault | used for all Page + IG calls |

- **Refresh:** there is no refresh grant for Meta user tokens; the long-lived exchange is the refresh. Because we derive a non-expiring Page token and discard the user token, no scheduled refresh is needed. Production adds a daily `debug_token` health check per account.
- **Failure recovery:** Graph error `190` (expired/revoked) on any send or sync flips the account to `needs_reauth`; the Channels page shows "Reconnect needed" and re-running the same flow replaces the Vault secret (the old one is deleted). Declined permissions are listed on the confirmation screen and re-requested with `auth_type=rerequest`. A user who cancels, an expired state, or a missing required scope redirect back to `/channels` with a readable message, never a blank page.

### 2.2 Instagram Professional discovery

```mermaid
sequenceDiagram
  autonumber
  actor Admin
  participant SPA
  participant OS as oauth-start
  participant OC as oauth-callback
  participant G as Graph API
  participant CA as confirm-assets
  participant DB as Postgres + Vault

  Admin->>SPA: "Connect with Instagram"
  SPA->>OS: platform=instagram
  OS-->>SPA: dialog URL (instagram_basic, instagram_manage_comments,<br/>instagram_manage_messages, pages_show_list, pages_read_engagement)
  Note over SPA,OC: Same state / code / long-lived exchange as 2.1
  OC->>G: GET /me/accounts?fields=id,name,instagram_business_account{id,username,profile_picture_url}
  OC->>OC: keep only Pages that HAVE a linked IG business account
  alt none found
    OC-->>SPA: /channels?error="Link an Instagram Professional account to a Page"
  else found
    OC->>DB: stage assets (IG id, @username, parent Page id, no tokens)
    OC-->>SPA: /channels/select
    Admin->>SPA: Confirm the IG account(s)
    SPA->>CA: confirm-assets
    CA->>G: Page token → POST /{page}/subscribed_apps
    CA->>DB: connected_accounts(platform=instagram, external_id=IG id, handle=@user)<br/>channel_credentials(page_id = parent Page, Page token in Vault)
  end
```

IG DMs and comment replies go through the **parent Page token** (`POST /{page}/messages`, `POST /{comment}/replies`), which is why `channel_credentials.page_id` is stored. The 24-hour window is enforced for IG DMs exactly as for Messenger.

### 2.3 WhatsApp Embedded Signup

```mermaid
sequenceDiagram
  autonumber
  actor Admin
  participant SPA
  participant SDK as FB JS SDK popup
  participant WS as whatsapp-signup
  participant G as Graph API
  participant DB as Postgres + Vault

  Admin->>SPA: "Connect WhatsApp via Meta"
  SPA->>SDK: FB.login({config_id, response_type:'code',<br/>override_default_response_type:true, extras:{setup:{}, sessionInfoVersion:'3'}})
  Admin->>SDK: Create / select WABA + phone number
  SDK-->>SPA: postMessage WA_EMBEDDED_SIGNUP FINISH {waba_id, phone_number_id}
  SDK-->>SPA: authResponse.code
  SPA->>WS: {code, wabaId, phoneNumberId} + JWT
  WS->>WS: requireMember(admin)
  WS->>G: code → business token (no redirect_uri for JS-SDK flow)
  WS->>G: debug_token (app token) → granular_scopes (fallback WABA discovery)
  WS->>G: GET /{waba} and GET /{waba}/phone_numbers with the NEW token
  Note over WS,G: Client-sent ids are untrusted hints. They are accepted only if<br/>this token can read them and the phone belongs to the WABA.
  WS->>G: POST /{waba}/subscribed_apps
  WS->>DB: Vault ← token; connected_accounts(mode=embedded_signup)
  WS-->>SPA: connected {phone, name}
```

**Sandbox fallback (clearly labelled "Meta Sandbox Test Number").** Full Embedded Signup needs Tech Provider approval, so the same card has a second tab. An admin enters the test number's WABA ID and Phone Number ID (from *WhatsApp → API Setup*). `whatsapp-sandbox` validates both against Graph using `META_WA_SYSTEM_TOKEN`, a **server-side secret**: no token is ever typed into or returned to the browser. Accounts are stored with `mode='sandbox'` and shown with an amber badge so they can't be mistaken for production connections. Live messaging then works end to end (webhook in, `send-reply` out).

**Failure recovery:** cancelled popup → readable toast, nothing stored; mismatched WABA/phone → rejected with a specific message; Graph `190` later → `needs_reauth`; WhatsApp business tokens from Embedded Signup are long-lived, and the production plan moves them to a system-user token owned by the Business Manager.

---

## 3. PostgreSQL schema, RLS & secret isolation

```mermaid
erDiagram
  workspaces ||--o{ workspace_members : has
  workspaces ||--o{ connected_accounts : owns
  connected_accounts ||--|| channel_credentials : "secret ref"
  connected_accounts ||--o{ conversations : receives
  conversations ||--o{ messages : contains
  conversations ||--o{ send_operations : "locks"
  workspaces ||--o{ webhook_events : logs
  workspaces ||--o{ oauth_states : "pending connect"
  workspaces ||--o{ pending_asset_selections : "pending connect"
  workspaces { uuid id PK  text name  uuid owner_id }
  workspace_members { uuid workspace_id PK  uuid user_id PK  enum role }
  connected_accounts { uuid id PK  enum platform  text external_id  enum mode  text status  text meta_user_id }
  channel_credentials { uuid account_id PK  uuid token_secret_id  text_arr scopes  text page_id  text waba_id }
  conversations { uuid id PK  enum kind  text external_thread_id  timestamptz last_inbound_at  uuid assigned_to  bool has_uncertain_send }
  messages { uuid id PK  text external_message_id  enum direction  uuid operation_id }
  webhook_events { uuid id PK  text dedupe_key  enum outcome }
  send_operations { uuid operation_id PK  enum status }
```

Key constraints: `unique(workspace_id, platform, external_id)` on accounts; `unique(account_id, external_thread_id)` on conversations; **`unique(account_id, external_message_id)` on messages**; `unique(dedupe_key)` on webhook events; partial unique index `send_operations(conversation_id) where status in ('pending','uncertain')`.

### RLS design

RLS is enabled on **every** table (a test asserts `relrowsecurity` for all of `public`). Clients (`anon`, `authenticated`) receive **SELECT only**, and only where a policy allows. Every write is either a `SECURITY DEFINER` RPC that re-checks the caller's role, or an Edge Function on `service_role`.

Two helpers keep policies short and non-recursive: `member_role(workspace_id)` and `can_read_conversation(workspace_id, assigned_to)`.

| Table | Admin | Marketing | Support Agent | Analyst | Outsider / anon |
|---|---|---|---|---|---|
| workspaces, workspace_members, connected_accounts | read | read | read | read | none |
| conversations / messages | all | all | **assigned to them + unassigned** | all (read-only) | none |
| webhook_events | read | none | none | none | none |
| channel_credentials | **none** | none | none | none | none |
| oauth_states, pending_asset_selections, send_operations, data_deletion_requests | none (service role only) | none | none | none | none |

| Action (RPC / function) | Admin | Marketing | Agent | Analyst |
|---|---|---|---|---|
| Connect / disconnect channel | ✓ | | | |
| Manage members | ✓ | | | |
| Assign conversation | ✓ | ✓ | | |
| Change status / mark read | ✓ | ✓ | ✓ (readable ones) | |
| Reply | ✓ | ✓ | ✓ (assigned/unassigned) | |
| Sync history | ✓ | ✓ | | |
| Resolve an uncertain send | ✓ | | | |

The suite in `tests/rls.test.ts` runs the real migrations in an in-process Postgres (PGlite) and proves: cross-tenant reads return zero rows; admins get `permission denied` on `channel_credentials`; clients cannot `INSERT/UPDATE/DELETE` any table; agents never see another agent's thread; analysts cannot mutate; vault RPCs are denied to clients.

### Secret storage

1. Tokens are written with `vault.create_secret` (authenticated encryption at rest, key held outside the database) through `store_secret()`, callable by `service_role` only.
2. `channel_credentials` stores only the **Vault secret id**, scopes, and parent ids. It has RLS on, **no policies, and all client grants revoked**: even an admin's JWT cannot select it.
3. `read_secret()` is the only decrypt path and is `service_role`-only.
4. Reconnect deletes the old secret; disconnect and the Data Deletion callback delete the secret and the credential row.
5. The browser bundle is scanned in CI (`scripts/check-secrets.mjs`) for `EAA…` tokens, `service_role`, `sb_secret_`, and server secret names.

---

## 4. Webhook security, idempotency & reply safety

### 4.1 Verification and ingestion

```mermaid
flowchart TD
  A[POST /meta-webhook] --> B{"body ≤ 2 MB?"}
  B -- no --> X1[413]
  B -- yes --> C["raw = await req.text()  (never parsed first)"]
  C --> D{"HMAC-SHA256(raw, app secret)<br/>== x-hub-signature-256 ?<br/>(crypto.subtle.verify, constant time)"}
  D -- no --> X2["401 · nothing stored"]
  D -- yes --> E["INSERT webhook_events<br/>ON CONFLICT(dedupe_key=sha256(raw)) DO NOTHING"]
  E --> F{"already processed / ignored?"}
  F -- yes --> OK1["200 EVENT_RECEIVED"]
  F -- no --> G["parseWebhook → normalized events"]
  G --> H["ingest_message RPC<br/>advisory lock per thread<br/>INSERT … ON CONFLICT(account_id, external_message_id) DO NOTHING"]
  H --> I{ok?}
  I -- yes --> J["outcome=processed → 200"]
  I -- no --> K["outcome=error → 500<br/>Meta retries; step H makes retries safe"]
```

- **GET challenge:** `hub.verify_token` compared with a constant-time function; the token lives only in an Edge Function secret.
- **Raw body:** the signature is computed over the exact bytes received. A unit test proves that re-serialised JSON of the same content *fails* verification, which is why the function reads `req.text()` before any `JSON.parse`.
- **Two dedupe layers.** Layer 1 (`webhook_events.dedupe_key`) short-circuits identical redeliveries. Layer 2 is the real guarantee: the database unique key `(account_id, external_message_id)`. If processing fails with 500 and Meta retries, the event is reprocessed (layer 1 only skips *completed* events) and layer 2 guarantees no duplicate message and no inflated unread counter (tested).
- **Echoes:** messages the Page itself sent arrive as `is_echo`; they land as `outbound` on the customer's thread and dedupe against the row `send-reply` already wrote (same `mid`).

### 4.2 The 24-hour window

Meta allows free-form replies to DMs only within 24 h of the customer's last message. `conversations.last_inbound_at` is maintained by `ingest_message` (only inbound messages advance it). `send-reply` checks `replyWindowOpen()` **before** any Graph call and returns 422 with a specific explanation. The UI mirrors it: a green/amber/red countdown chip and a disabled composer with the reason. Comments have no 24 h rule. A Graph window error (`551`, subcode `2018278`, WA `131047`) is also mapped to the same message as a backstop.

### 4.3 Send safety: idempotency key, lock and the `uncertain` state

```mermaid
stateDiagram-v2
  [*] --> pending: claim_send(operation_id)  (partial unique index = one active send per conversation)
  pending --> sent: Graph 2xx with message id
  pending --> failed: Graph 4xx (definite rejection)
  pending --> uncertain: timeout · network error · 5xx · 2xx without id
  pending --> uncertain: worker died (>2 min old, demoted by next claim)
  uncertain --> resolved: Admin checked the platform → "delivered" / "not delivered"
  sent --> [*]
  failed --> [*]
  resolved --> [*]
```

1. **Confirmation:** the UI shows a dialog with the exact text and recipient before anything is sent.
2. **`operation_id`:** a UUID created when the user confirms *that text*. If the request fails without a server answer (offline, tab throttled), the dialog keeps the **same** id and says "retrying is safe". A different text gets a new id.
3. **Server-side lock:** `claim_send` returns the stored row for a repeated `operation_id` (`created=false`) and `send-reply` returns that status **without calling Meta**. A different `operation_id` for a conversation with a `pending` or `uncertain` send hits the partial unique index and is rejected with 409.
4. **Ambiguity rule:** once the Graph request is dispatched, any outcome that doesn't prove delivery or definite rejection (timeout, abort, 5xx, 2xx with no message id) becomes `uncertain`. The function returns 202, sets `conversations.has_uncertain_send`, and **never retries automatically**. The inbox shows a red banner and pauses sending for that thread.
5. **Reconciliation:** an admin checks the platform and records "delivered / not delivered" (`resolve_uncertain_send`), which releases the lock. If Meta later delivers the webhook echo, `(account_id, external_message_id)` already dedupes it.

Tested: duplicate `operation_id` → no second claim; active/uncertain send blocks a second `operation_id`; admin resolution unblocks; 5xx classified ambiguous, 4xx not.

### 4.4 Rate limiting & abuse protection

Meta enforces its own limits, but OmniConnect also protects itself and its customers' pages from a runaway script, a compromised account, or a flood of forged webhooks.

| Where | Limit (per user, per workspace) | Why |
|---|---|---|
| `send-reply` | 30 / minute | Real messages to real customers; stops a loop from spamming |
| `sync-channel` | 5 / minute | Fans out to several Graph calls per request |
| `oauth-start` | 10 / 10 minutes | Each call writes a server-side `state` row |
| `whatsapp-signup`, `whatsapp-sandbox` | 5 / 10 minutes each | Exercises Graph with real credentials |
| `get-selection`, `confirm-assets` | 10 / 10 minutes each | Staged-selection reads / writes |
| `meta-webhook` (forged requests) | 30 bad signatures / minute / IP | Cheap shedding before any body is read |

**How it works**

- `check_rate_limit(key, limit, window)` is a `SECURITY DEFINER` function over a `rate_limits(key, window_start, hits)` table. The counter is incremented with `INSERT … ON CONFLICT DO UPDATE`, so two simultaneous requests cannot both slip under the limit. Table and function are server-only (RLS on, no client grants).
- Keys are `endpoint:workspace:user`, and the check runs **after** authentication so anonymous traffic can never spend a real user's budget.
- Over the limit, the function answers **HTTP 429** with a `Retry-After` header and a JSON `retryAfter`; the UI turns that into "You're going a little fast. Please wait 42s and try again." Rules live in one file (`_shared/limits.ts`).
- **Fails open:** if the counter is unavailable we log and allow the request, so a limiter outage cannot take sending down.
- Webhook shedding uses a small in-memory counter per isolate. That is deliberately best effort (isolates are short-lived and not shared) and only cuts repeated forged traffic early; the HMAC check remains the real gate, and genuine Meta deliveries are never rate limited by us.

**Known trade-offs.** Fixed windows allow up to 2× the limit across a window boundary (acceptable here; a sliding window or token bucket is the upgrade if needed). Limits are per user, so a very large team sharing one workspace may need a workspace-level budget added in production. Meta's own limits (codes 4, 17, 32, 613, 429) are still mapped to a readable message.

---

## 5. Meta App Review & production readiness plan

**Permissions to request (Advanced Access), each with a screencast and use-case text**

| Permission | Why OmniConnect needs it | Reviewer demo |
|---|---|---|
| `pages_show_list` | Let an admin choose which Pages to connect | Login → asset selection screen |
| `pages_read_engagement` | Read Page posts and comments for the inbox | Comment appears in inbox |
| `pages_read_user_content` | Read customer comments/content on Page posts | Same flow |
| `pages_manage_posts` | Reply to / moderate comments on the Page's posts (brief-mandated scope) | Reply to a comment |
| `pages_manage_messages` | Read and send Messenger conversations | DM in, reply out |
| `instagram_basic` | Read the IG Professional profile/media | Account discovery |
| `instagram_manage_comments` | Read and reply to IG comments | Comment reply |
| `instagram_manage_messages` | IG Direct inbox and replies | DM reply in window |
| `whatsapp_business_management` | Manage WABA / phone numbers, subscribe webhooks | Embedded Signup |
| `whatsapp_business_messaging` | Send/receive WhatsApp messages | Message round trip |

Request only what the shipped UI uses; remove `pages_manage_posts` if post management is not shipped (reviewers reject unused scopes).

**Steps**

1. **App basics:** privacy policy URL (`/privacy`), Terms URL (`/terms`), app icon, category, contact email, **Data Deletion Callback URL** `https://<project>.supabase.co/functions/v1/data-deletion` (or instruction URL `/data-deletion`). The callback verifies Meta's `signed_request` HMAC, deletes the user's connected accounts and Vault secrets, and returns `{url, confirmation_code}` pointing at a status page.
2. **Business Verification** of Creativex in Meta Business Manager (legal documents, domain verification, business phone/email). Required for Advanced Access and for Tech Provider status. Typically days to weeks, so start on day 1.
3. **Tech Provider onboarding (WhatsApp):** complete Business Verification → add the app to the Business → request the WhatsApp permissions at Advanced Access → submit the Tech Provider application and the Embedded Signup demo → create the Embedded Signup **Configuration** (`config_id`, with the `whatsapp_business_management` / `_messaging` permission set) → solution agreement. Until approved, Embedded Signup works only for app admins/testers; the Sandbox tab covers testing.
4. **Webhooks:** register one callback URL + verify token; subscribe objects `page` (`messages`, `messaging_postbacks`, `feed`), `instagram` (`messages`, `comments`), `whatsapp_business_account` (`messages`). Per-Page `subscribed_apps` is done at connect time.
5. **Review submission:** per permission, a 2-3 minute screencast showing the complete flow from login to the permission being used, test-user credentials, and a written use case. Ensure the reviewer can reach the app (a demo workspace with seeded data, not just empty states).
6. **Production hygiene:** move app from Development to Live mode only after approval; pin a Graph version and track its deprecation date; alert on webhook 4xx/5xx and on `needs_reauth` accounts; WhatsApp message *templates* (utility/marketing) for conversations outside 24 h; a registered phone-number PIN step for newly onboarded numbers; rate-limit handling per Page/WABA.

**Privacy policy must state:** what data is received (customer messages, names, phone numbers), purpose, that data is not sold or used for ads/ML training, encryption and role-based access, retention, how to request deletion, and a contact. The shipped `/privacy` page covers these and reads its contact from `VITE_CONTACT_EMAIL`.

---

## 6. 3-month production integration proposal (Firebase stack)

**Target:** React 19 + TypeScript, Firebase Auth, Cloud Firestore, Cloud Functions v2 (Node 22), Google Secret Manager. The prototype's *design* ports one-for-one; only the primitives change.

| Concern | Supabase prototype | Firebase production |
|---|---|---|
| App login | Supabase Auth (email, Facebook identity scopes) | Firebase Auth (email/password + Facebook provider, same identity-only scopes) |
| Tenancy | `workspaces`, `workspace_members`, RLS | `workspaces/{id}` + `workspaces/{id}/members/{uid}`; **Security Rules** with `get()` on the member doc (and a custom claim cache for hot paths) |
| Roles | `member_role()` in policies | Same four roles in the member doc, evaluated in rules and re-checked in functions |
| Secrets | Vault + `channel_credentials` | Tokens envelope-encrypted with Cloud KMS, stored in a **deny-all** collection (`rules: allow read, write: if false`), read only by Functions' service account. App secret / verify token in **Secret Manager** (`defineSecret`) |
| Webhook | Edge Function | `onRequest` v2 function; **`req.rawBody`** (Buffer) is used for HMAC, so the same raw-body guarantee holds. `crypto.timingSafeEqual` for comparison |
| Dedupe | `unique(account_id, external_message_id)` | Deterministic doc id `messages/{accountId}_{externalMessageId}` written with `create()` (fails if it exists), so retries are naturally idempotent |
| One active send per thread | partial unique index | Firestore **transaction** on `sendOps/{operationId}` plus the conversation's `activeSendId`: claim only if empty |
| Realtime | Realtime channels | `onSnapshot` listeners (rule-scoped) |
| OAuth state | `oauth_states` | `oauthStates/{sha256}` with TTL policy; consume in a transaction (delete-and-read) |
| Scheduled work | n/a | Cloud Scheduler → token health check (`debug_token`), stale `pending` sends → `uncertain`, state/TTL cleanup |

**Plan**

*Month 1: foundation and parity.* Week 1: read the existing codebase, agree data model, stand up emulator suite and CI, security-rules test harness (same cases as `rls.test.ts`). Week 2: Auth + workspace/membership + rules for the four roles; port `webhook-parse`, `crypto`, `window`, `graph-errors` unchanged (they are dependency-free TypeScript). Weeks 3-4: Functions v2 for OAuth start/callback/confirm (state, long-lived exchange, asset confirmation, KMS token store), Facebook + Instagram end to end in dev mode.

*Month 2: messaging and WhatsApp.* Weeks 5-6: raw-body webhook, dedupe, ingest transaction, `sync`, inbox UI port (React 19 components largely reusable; swap the data layer behind a small repository interface). Week 7: send pipeline: confirm dialog, `operationId`, transactional lock, `uncertain` state, admin reconciliation. Week 8: WhatsApp Embedded Signup + sandbox, templates for out-of-window messages. Start **Business Verification / Tech Provider** paperwork in week 1 so approval lands here.

*Month 3: hardening and release.* Weeks 9-10: App Review submissions + screencasts, Data Deletion callback, privacy policy; load test webhook bursts; Firestore index and cost review (reads per inbox open); idempotency chaos tests (kill function mid-send). Week 11: observability (structured logs, alerts on 5xx / `needs_reauth` / uncertain sends), runbooks, backup/export, penetration checklist (CSRF state, SSRF in media fetch, rules fuzzing). Week 12: staged rollout behind a flag to one tenant, migration of existing data via a one-off script with dry-run + reconciliation counts, cutover and handover docs.

**Risks & mitigations:** Meta review timing (start verification first; keep sandbox for demos) · Firestore lacks unique constraints (deterministic ids + transactions replace them) · rules complexity (emulator tests per role) · cost of listener fan-out (scope queries by workspace and assignee, cap pages) · token compromise blast radius (KMS key per environment, rotation runbook).

**Deliverables each month:** a working vertical slice in the real codebase behind a feature flag, tests that mirror those in this repository, and a short written changelog, so progress is verifiable every two weeks.

---

## 7. Known gaps (honest scope notes)

- **Not live-verified in this repository's CI:** Meta-dependent flows need a real Meta app; run them with the steps in the README. Everything database-side (RLS, idempotency, locks) and all pure logic (HMAC, window, parsing, error mapping) is covered by automated tests.
- Nested comment replies are ingested from webhooks but the history sync only backfills top-level comments.
- No WhatsApp template-message sending yet (out-of-window WA replies are blocked with an explanation).
- Newly onboarded WhatsApp numbers may need the Cloud API `register` (PIN) step; sandbox numbers are pre-registered by Meta.
- Media/attachments are shown as `[type]` placeholders; media download and storage are out of scope for the assessment.
- No scheduled token health job yet: `needs_reauth` is set reactively on Graph `190`.
