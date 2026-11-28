-- RPCs. Client-callable ones validate role inside the function; server-only ones are granted
-- to service_role alone.

-- ───────────── Client-callable (authenticated) ─────────────

create function public.create_workspace(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); wid uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if char_length(trim(p_name)) not between 2 and 80 then
    raise exception 'Workspace name must be 2-80 characters';
  end if;
  insert into public.workspaces (name, owner_id) values (trim(p_name), uid) returning id into wid;
  insert into public.workspace_members (workspace_id, user_id, role, display_name, email)
    select wid, u.id, 'admin',
           coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1), 'Owner'),
           coalesce(u.email, '')
    from auth.users u where u.id = uid;
  return wid;
end $$;

-- Admin adds an already-registered user, changes a role, or removes a member.
create function public.manage_member(p_workspace uuid, p_email text, p_role public.member_role, p_remove boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not public.has_role(p_workspace, array['admin']::public.member_role[]) then
    raise exception 'Administrator access required';
  end if;
  select id into target from auth.users where lower(email) = lower(trim(p_email));
  if target is null then raise exception 'That person must sign up first'; end if;
  if target = (select owner_id from public.workspaces where id = p_workspace) then
    raise exception 'The workspace owner cannot be changed or removed';
  end if;
  if p_remove then
    delete from public.workspace_members where workspace_id = p_workspace and user_id = target;
  else
    insert into public.workspace_members (workspace_id, user_id, role, display_name, email)
      select p_workspace, u.id, p_role,
             coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
             u.email
      from auth.users u where u.id = target
    on conflict (workspace_id, user_id) do update set role = excluded.role;
  end if;
end $$;

-- Status / assignment / read marker. Analysts are read-only; agents may only touch what they can read.
create function public.update_conversation(
  p_conversation uuid, p_status text default null, p_assigned_to uuid default null,
  p_set_assignee boolean default false, p_mark_read boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.conversations; r public.member_role;
begin
  select * into c from public.conversations where id = p_conversation;
  if not found then raise exception 'Conversation not found'; end if;
  r := public.member_role(c.workspace_id);
  if r is null or r = 'analyst' or not public.can_read_conversation(c.workspace_id, c.assigned_to) then
    raise exception 'Conversation access denied';
  end if;
  if p_set_assignee then
    if r not in ('admin', 'marketing') then raise exception 'Manager access required to assign'; end if;
    if p_assigned_to is not null and not exists (
      select 1 from public.workspace_members where workspace_id = c.workspace_id and user_id = p_assigned_to
    ) then raise exception 'Assignee must belong to this workspace'; end if;
  end if;
  if p_status is not null and p_status not in ('open', 'pending', 'resolved') then
    raise exception 'Invalid status';
  end if;
  update public.conversations set
    status = coalesce(p_status, status),
    assigned_to = case when p_set_assignee then p_assigned_to else assigned_to end,
    unread_count = case when p_mark_read then 0 else unread_count end
  where id = p_conversation;
end $$;

revoke all on function public.create_workspace(text), public.manage_member(uuid, text, public.member_role, boolean),
  public.update_conversation(uuid, text, uuid, boolean, boolean) from public, anon;
grant execute on function public.create_workspace(text), public.manage_member(uuid, text, public.member_role, boolean),
  public.update_conversation(uuid, text, uuid, boolean, boolean) to authenticated;

-- ───────────── Server-only (service_role) ─────────────

-- Vault wrappers: the only way tokens are written / read.
create function public.store_secret(p_secret text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  return vault.create_secret(p_secret, p_name || ':' || gen_random_uuid()::text, 'OmniConnect channel token');
end $$;

create function public.read_secret(p_id uuid) returns text
language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where id = p_id
$$;

create function public.delete_secret(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from vault.secrets where id = p_id
$$;

-- Single-use OAuth state: DELETE ... RETURNING means a replayed callback finds nothing.
create function public.consume_oauth_state(p_hash text) returns public.oauth_states
language plpgsql security definer set search_path = '' as $$
declare s public.oauth_states;
begin
  delete from public.oauth_states where id = p_hash and expires_at > now() returning * into s;
  delete from public.oauth_states where expires_at <= now();  -- opportunistic cleanup
  return s;
end $$;

-- Idempotent ingest. Returns true only when a NEW message row was created.
create function public.ingest_message(
  p_account uuid, p_kind public.conversation_kind, p_thread text, p_customer_id text, p_customer_name text,
  p_context text, p_external_message_id text, p_direction public.message_direction, p_body text,
  p_author text, p_sent_at timestamptz, p_status public.message_status default 'received')
returns boolean language plpgsql security definer set search_path = '' as $$
declare acc public.connected_accounts; cid uuid; created boolean;
begin
  select * into acc from public.connected_accounts where id = p_account;
  if not found then raise exception 'Unknown account'; end if;
  -- Serialize writers per thread so concurrent retries cannot interleave counters.
  perform pg_advisory_xact_lock(hashtextextended(p_account::text || p_thread, 0));

  insert into public.conversations (workspace_id, account_id, platform, kind, external_thread_id,
      customer_external_id, customer_name, context, preview, last_message_at)
    values (acc.workspace_id, p_account, acc.platform, p_kind, p_thread, p_customer_id,
      coalesce(nullif(p_customer_name, ''), 'Customer'), p_context, left(p_body, 200), p_sent_at)
  on conflict (account_id, external_thread_id) do update
    set customer_name = case when p_direction = 'inbound' and nullif(p_customer_name, '') is not null
                             then p_customer_name else public.conversations.customer_name end
  returning id into cid;

  insert into public.messages (workspace_id, conversation_id, account_id, external_message_id, direction,
      body, author_name, sent_at, status)
    values (acc.workspace_id, cid, p_account, p_external_message_id, p_direction, p_body, p_author, p_sent_at, p_status)
  on conflict (account_id, external_message_id) do nothing;
  get diagnostics created = row_count;   -- 1 when inserted, 0 on duplicate

  if created then
    update public.conversations set
      last_message_at = greatest(last_message_at, p_sent_at),
      preview = case when p_sent_at >= last_message_at then left(p_body, 200) else preview end,
      last_inbound_at = case when p_direction = 'inbound'
                             then greatest(coalesce(last_inbound_at, p_sent_at), p_sent_at) else last_inbound_at end,
      unread_count = unread_count + (case when p_direction = 'inbound' then 1 else 0 end),
      status = case when p_direction = 'inbound' and status = 'resolved' then 'open' else status end
    where id = cid;
  end if;
  return created;
end $$;

-- Claim a send. Returns {created, blocked, operation}:
--   created=true               a new pending send was recorded: caller may call Meta
--   created=false, !blocked    this operation_id already exists: return its stored status, do NOT call Meta
--   blocked=true               another send on this conversation is pending/uncertain: caller must refuse
-- A pending send older than 2 minutes (crashed worker) is demoted to 'uncertain' rather than silently retried.
-- Blocking is RETURNED, not raised: raising would roll back the demotion in the same transaction.
create function public.claim_send(p_operation uuid, p_conversation uuid, p_user uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare op public.send_operations; c public.conversations;
begin
  select * into op from public.send_operations where operation_id = p_operation;
  if found then return jsonb_build_object('created', false, 'blocked', false, 'operation', to_jsonb(op)); end if;
  select * into c from public.conversations where id = p_conversation;
  if not found then raise exception 'Conversation not found'; end if;

  update public.send_operations set status = 'uncertain', updated_at = now(),
    error = 'Worker stopped before confirming delivery'
  where conversation_id = p_conversation and status = 'pending' and created_at < now() - interval '2 minutes';
  update public.conversations set has_uncertain_send = true
  where id = p_conversation and exists (
    select 1 from public.send_operations where conversation_id = p_conversation and status = 'uncertain');

  begin
    insert into public.send_operations (operation_id, workspace_id, conversation_id, user_id, body)
      values (p_operation, c.workspace_id, p_conversation, p_user, p_body) returning * into op;
    return jsonb_build_object('created', true, 'blocked', false, 'operation', to_jsonb(op));
  exception when unique_violation then
    select * into op from public.send_operations where operation_id = p_operation;
    if found then return jsonb_build_object('created', false, 'blocked', false, 'operation', to_jsonb(op)); end if;
    return jsonb_build_object('created', false, 'blocked', true, 'operation', null);
  end;
end $$;

create function public.finish_send(p_operation uuid, p_status public.send_status, p_external_id text, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
declare op public.send_operations;
begin
  update public.send_operations set status = p_status, external_message_id = p_external_id,
    error = p_error, updated_at = now()
  where operation_id = p_operation returning * into op;
  update public.conversations set has_uncertain_send = (p_status = 'uncertain')
  where id = op.conversation_id and (p_status = 'uncertain' or has_uncertain_send);
end $$;

-- Admin reconciles an uncertain send after checking the platform. Keyed by conversation because
-- clients cannot read send_operations.
create function public.resolve_uncertain_send(p_conversation uuid, p_delivered boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.conversations;
begin
  select * into c from public.conversations where id = p_conversation;
  if not found then raise exception 'Conversation not found'; end if;
  if not public.has_role(c.workspace_id, array['admin']::public.member_role[]) then
    raise exception 'Administrator access required';
  end if;
  update public.send_operations set status = 'resolved', updated_at = now(),
    error = case when p_delivered then 'Admin confirmed delivered' else 'Admin confirmed not delivered' end
  where conversation_id = p_conversation and status = 'uncertain';
  update public.conversations set has_uncertain_send = false where id = p_conversation;
end $$;
revoke all on function public.resolve_uncertain_send(uuid, boolean) from public, anon;
grant execute on function public.resolve_uncertain_send(uuid, boolean) to authenticated;

revoke all on function public.store_secret(text, text), public.read_secret(uuid), public.delete_secret(uuid),
  public.consume_oauth_state(text), public.claim_send(uuid, uuid, uuid, text),
  public.finish_send(uuid, public.send_status, text, text),
  public.ingest_message(uuid, public.conversation_kind, text, text, text, text, text, public.message_direction, text, text, timestamptz, public.message_status)
  from public, anon, authenticated;
grant execute on function public.store_secret(text, text), public.read_secret(uuid), public.delete_secret(uuid),
  public.consume_oauth_state(text), public.claim_send(uuid, uuid, uuid, text),
  public.finish_send(uuid, public.send_status, text, text),
  public.ingest_message(uuid, public.conversation_kind, text, text, text, text, text, public.message_direction, text, text, timestamptz, public.message_status)
  to service_role;
