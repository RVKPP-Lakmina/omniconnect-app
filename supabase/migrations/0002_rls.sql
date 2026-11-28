-- Row-Level Security. RLS is enabled on EVERY table.
-- Clients (anon / authenticated) get SELECT only, and only where the policy allows.
-- channel_credentials, oauth_states, pending_asset_selections, send_operations have NO grants
-- and NO policies for clients: they are reachable exclusively by service_role (Edge Functions).

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.channel_credentials enable row level security;
alter table public.oauth_states enable row level security;
alter table public.pending_asset_selections enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.webhook_events enable row level security;
alter table public.send_operations enable row level security;
alter table public.data_deletion_requests enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.workspaces, public.workspace_members, public.connected_accounts,
  public.conversations, public.messages, public.webhook_events to authenticated;
grant all on all tables in schema public to service_role;

-- Helpers. SECURITY DEFINER so policies can read workspace_members without recursing into its own RLS.
create function public.member_role(wid uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select role from public.workspace_members where workspace_id = wid and user_id = auth.uid()
$$;

create function public.has_role(wid uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.member_role(wid) = any (roles), false)
$$;

-- Can the caller see this conversation?
--   admin / marketing / analyst : every conversation in the workspace
--   agent                       : conversations assigned to them, or unassigned ones (the shared queue)
create function public.can_read_conversation(wid uuid, assignee uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case public.member_role(wid)
    when 'admin' then true
    when 'marketing' then true
    when 'analyst' then true
    when 'agent' then assignee is null or assignee = auth.uid()
    else false
  end
$$;

create policy workspaces_select on public.workspaces for select to authenticated
  using (public.member_role(id) is not null);

create policy members_select on public.workspace_members for select to authenticated
  using (public.member_role(workspace_id) is not null);

create policy accounts_select on public.connected_accounts for select to authenticated
  using (public.member_role(workspace_id) is not null);

create policy conversations_select on public.conversations for select to authenticated
  using (public.can_read_conversation(workspace_id, assigned_to));

create policy messages_select on public.messages for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and public.can_read_conversation(c.workspace_id, c.assigned_to)
  ));

-- Webhook log: admins only (it contains raw customer payloads).
create policy webhook_events_select on public.webhook_events for select to authenticated
  using (workspace_id is not null and public.has_role(workspace_id, array['admin']::public.member_role[]));

-- Realtime respects these policies.
alter publication supabase_realtime add table public.conversations, public.messages;
