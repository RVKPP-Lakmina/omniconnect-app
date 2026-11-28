-- OmniConnect schema. Multi-tenant: every business row carries workspace_id.
-- Writes by clients are NOT allowed directly (see 0002_rls.sql); they go through
-- security-definer RPCs (0003) or Edge Functions running as service_role.

create type public.member_role as enum ('admin', 'marketing', 'agent', 'analyst');
create type public.platform as enum ('facebook', 'instagram', 'whatsapp');
create type public.account_mode as enum ('oauth', 'embedded_signup', 'sandbox');
create type public.conversation_kind as enum ('dm', 'comment');
create type public.message_direction as enum ('inbound', 'outbound');
create type public.message_status as enum ('received', 'sending', 'sent', 'failed', 'uncertain');
create type public.send_status as enum ('pending', 'sent', 'failed', 'uncertain', 'resolved');

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  display_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

-- Public-safe description of a connected channel. Contains NO tokens.
create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  platform public.platform not null,
  external_id text not null,            -- Page ID, IG business account ID, or WA phone_number_id
  display_name text not null,
  handle text,                          -- IG username / WA display phone number
  avatar_url text,
  mode public.account_mode not null default 'oauth',
  status text not null default 'connected' check (status in ('connected', 'needs_reauth', 'disconnected')),
  token_expires_at timestamptz,         -- informational only
  connected_by uuid references auth.users (id),
  meta_user_id text,                    -- Facebook user who authorized (for Data Deletion callback)
  created_at timestamptz not null default now(),
  unique (workspace_id, platform, external_id)
);
create index connected_accounts_meta_user_idx on public.connected_accounts (meta_user_id);
create index connected_accounts_ext_idx on public.connected_accounts (platform, external_id);

-- SECRET STORE. RLS on, zero policies, all client grants revoked (0002).
-- The tokens themselves live in Supabase Vault; this table only holds Vault ids.
create table public.channel_credentials (
  account_id uuid primary key references public.connected_accounts (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  token_secret_id uuid not null,        -- vault.secrets.id of the Page / system token
  scopes text[] not null default '{}',
  page_id text,                         -- parent Page (FB + IG)
  waba_id text,                         -- WhatsApp Business Account
  updated_at timestamptz not null default now()
);

-- Server-side OAuth state. Only the SHA-256 of the state is stored. Single use, 10 minutes.
create table public.oauth_states (
  id text primary key,                  -- sha256(state) hex
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform public.platform not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Holds the long-lived user token (in Vault) + discovered assets between callback and confirmation.
create table public.pending_asset_selections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform public.platform not null,
  user_token_secret_id uuid not null,
  granted_scopes text[] not null default '{}',
  declined_scopes text[] not null default '{}',
  assets jsonb not null default '[]',   -- [{id,name,category,picture,ig:{id,username}}] — no tokens
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  account_id uuid not null references public.connected_accounts (id) on delete cascade,
  platform public.platform not null,
  kind public.conversation_kind not null,
  external_thread_id text not null,     -- PSID/IGSID/wa_id for DMs, comment id for comments
  customer_external_id text,
  customer_name text not null default 'Customer',
  context text,                         -- post/media caption for comments
  preview text not null default '',
  last_inbound_at timestamptz,
  last_message_at timestamptz not null default now(),
  unread_count int not null default 0,
  status text not null default 'open' check (status in ('open', 'pending', 'resolved')),
  assigned_to uuid references auth.users (id) on delete set null,
  has_uncertain_send boolean not null default false,
  created_at timestamptz not null default now(),
  unique (account_id, external_thread_id)
);
create index conversations_ws_activity_idx on public.conversations (workspace_id, last_message_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  account_id uuid not null references public.connected_accounts (id) on delete cascade,
  external_message_id text not null,
  direction public.message_direction not null,
  body text not null default '',
  author_name text,
  sent_at timestamptz not null,
  status public.message_status not null default 'received',
  operation_id uuid unique,             -- idempotency key for outbound sends
  created_at timestamptz not null default now(),
  -- Brief requirement: Meta retries must never create duplicate messages.
  unique (account_id, external_message_id)
);
create index messages_conv_idx on public.messages (conversation_id, sent_at);

-- Audit log of every webhook delivery, de-duplicated by payload hash.
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete cascade,
  dedupe_key text not null unique,      -- sha256(raw body)
  object text not null,
  signature_valid boolean not null default true,
  payload jsonb not null,
  outcome text not null default 'received' check (outcome in ('received', 'processed', 'ignored', 'error')),
  error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create index webhook_events_ws_idx on public.webhook_events (workspace_id, received_at desc);

-- Meta Data Deletion Callback ledger (the status URL reads from this).
create table public.data_deletion_requests (
  code text primary key,
  meta_user_id text not null,
  status text not null default 'completed' check (status in ('pending', 'completed')),
  accounts_removed int not null default 0,
  requested_at timestamptz not null default now()
);

-- Server-side lock + ledger for outbound sends.
create table public.send_operations (
  operation_id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id),
  body text not null,
  status public.send_status not null default 'pending',
  external_message_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- At most ONE unresolved send per conversation: a pending or uncertain send blocks new ones.
create unique index send_operations_one_active
  on public.send_operations (conversation_id) where status in ('pending', 'uncertain');
