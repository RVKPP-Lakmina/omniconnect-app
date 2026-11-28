// Webhook delivery ledger: the first dedupe layer (identical redeliveries of the same body).
import { db, ok, one } from './db.ts';

export interface ClaimedEvent {
  id: string;
  /** True when this exact payload was already handled successfully, so it can be skipped. */
  alreadyHandled: boolean;
}

/**
 * Records the delivery (keyed by the SHA-256 of the raw body) and reports whether it was already
 * completed. Deliveries that previously errored are NOT skipped, so a Meta retry gets reprocessed.
 */
export async function claimWebhookEvent(
  dedupeKey: string,
  object: string,
  payload: unknown,
): Promise<ClaimedEvent> {
  const insert = await db
    .from('webhook_events')
    .upsert(
      { dedupe_key: dedupeKey, object, payload, signature_valid: true },
      { onConflict: 'dedupe_key', ignoreDuplicates: true },
    )
    .select('id');

  const row = one(
    await db.from('webhook_events').select('id, outcome').eq('dedupe_key', dedupeKey).single(),
  );
  const wasInserted = Boolean(insert.data?.length);
  const completed = ['processed', 'ignored'].includes(row.outcome);

  return { id: row.id, alreadyHandled: !wasInserted && completed };
}

export async function markEventProcessed(
  eventId: string,
  outcome: 'processed' | 'ignored',
  workspaceId: string | null,
) {
  ok(
    await db
      .from('webhook_events')
      .update({
        outcome,
        workspace_id: workspaceId,
        processed_at: new Date().toISOString(),
        error: null,
      })
      .eq('id', eventId),
  );
}

export async function markEventFailed(eventId: string, message: string) {
  await db
    .from('webhook_events')
    .update({ outcome: 'error', error: message.slice(0, 500) })
    .eq('id', eventId);
}
