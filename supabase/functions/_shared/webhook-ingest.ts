// Turning normalized webhook events into conversations + messages.
import { db, loadToken, ok, one } from './db.ts';
import { graph } from './graph.ts';
import type { NormalizedEvent } from './webhook-parse.ts';

/** Best-effort display name for a new DM thread (webhooks only carry the sender id). */
async function fetchProfileName(
  accountId: string,
  platform: string,
  customerId: string,
): Promise<string | null> {
  try {
    const credentials = one(
      await db
        .from('channel_credentials')
        .select('token_secret_id')
        .eq('account_id', accountId)
        .single(),
    );
    const token = await loadToken(credentials.token_secret_id);
    const profile = await graph<{ name?: string; username?: string }>(customerId, token, {
      query: { fields: platform === 'instagram' ? 'name,username' : 'name' },
      timeoutMs: 5000,
    });

    return profile.name ?? profile.username ?? null;
  } catch {
    return null;
  }
}

async function threadExists(accountId: string, thread: string): Promise<boolean> {
  const existing = ok(
    await db
      .from('conversations')
      .select('id')
      .eq('account_id', accountId)
      .eq('external_thread_id', thread)
      .maybeSingle(),
  );

  return Boolean(existing);
}

/**
 * Ingest one event for every workspace that has this channel connected.
 * Returns the ids of the workspaces it was delivered to.
 *
 * Idempotent: `ingest_message` relies on the unique key (account_id, external_message_id), so
 * replaying the same event never creates a second message.
 */
export async function ingestEvent(event: NormalizedEvent): Promise<string[]> {
  const accounts = ok(
    await db
      .from('connected_accounts')
      .select('id, workspace_id')
      .eq('platform', event.platform)
      .eq('external_id', event.ownerId)
      .eq('status', 'connected'),
  );
  const workspaceIds: string[] = [];

  for (const account of accounts ?? []) {
    let customerName = event.customerName;
    const isNewInboundDm = event.kind === 'dm' && event.direction === 'inbound';

    if (!customerName && isNewInboundDm && !(await threadExists(account.id, event.thread))) {
      customerName = await fetchProfileName(account.id, event.platform, event.thread);
    }

    ok(
      await db.rpc('ingest_message', {
        p_account: account.id,
        p_kind: event.kind,
        p_thread: event.thread,
        p_customer_id: event.customerId,
        p_customer_name: customerName,
        p_context: event.context,
        p_external_message_id: event.externalMessageId,
        p_direction: event.direction,
        p_body: event.body,
        p_author: event.direction === 'inbound' ? customerName : null,
        p_sent_at: event.sentAt.toISOString(),
      }),
    );

    workspaceIds.push(account.workspace_id);
  }

  return workspaceIds;
}

/** Ingest every event in a delivery. Returns the set of workspaces that received something. */
export async function ingestEvents(events: NormalizedEvent[]): Promise<Set<string>> {
  const workspaceIds = new Set<string>();

  for (const event of events) {
    for (const workspaceId of await ingestEvent(event)) workspaceIds.add(workspaceId);
  }

  return workspaceIds;
}
