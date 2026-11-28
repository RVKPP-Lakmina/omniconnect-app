import { db, ok, one, loadToken } from './db.ts';
import { graph } from './graph.ts';

// deno-lint-ignore no-explicit-any
type Json = any;

interface AccountRow {
  id: string;
  platform: 'facebook' | 'instagram' | 'whatsapp';
  external_id: string;
}

async function ingest(
  accountId: string,
  a: {
    kind: 'dm' | 'comment';
    thread: string;
    customerId: string | null;
    customerName: string | null;
    context: string | null;
    mid: string;
    direction: 'inbound' | 'outbound';
    body: string;
    author: string | null;
    sentAt: Date;
  },
): Promise<boolean> {
  return ok(
    await db.rpc('ingest_message', {
      p_account: accountId,
      p_kind: a.kind,
      p_thread: a.thread,
      p_customer_id: a.customerId,
      p_customer_name: a.customerName,
      p_context: a.context,
      p_external_message_id: a.mid,
      p_direction: a.direction,
      p_body: a.body,
      p_author: a.author,
      p_sent_at: a.sentAt.toISOString(),
    }),
  ) as boolean;
}

/**
 * Pull recent history so the inbox is useful immediately (and in Development Mode, where
 * webhooks for non-test users are limited). Webhooks remain the real-time path.
 */
export async function syncAccount(acc: AccountRow): Promise<{ imported: number; note?: string }> {
  if (acc.platform === 'whatsapp') {
    return {
      imported: 0,
      note: 'WhatsApp Cloud API has no history endpoint. Messages arrive in real time via webhook.',
    };
  }

  const cred = one(
    await db
      .from('channel_credentials')
      .select('token_secret_id, page_id')
      .eq('account_id', acc.id)
      .single(),
  );
  const token = await loadToken(cred.token_secret_id);
  const owner = acc.external_id;
  const isIg = acc.platform === 'instagram';
  let imported = 0;

  // Direct messages (Messenger / Instagram Direct)
  const convs: Json = await graph(`${isIg ? cred.page_id : owner}/conversations`, token, {
    query: {
      platform: isIg ? 'instagram' : 'messenger',
      limit: '15',
      fields: 'id,participants{id,name,username},messages.limit(15){id,message,from,created_time}',
    },
  }).catch(() => ({ data: [] }));

  for (const c of convs.data ?? []) {
    const customer = (c.participants?.data ?? []).find((p: Json) => p.id !== owner);

    if (!customer) continue;

    for (const m of c.messages?.data ?? []) {
      if (!m.id || !m.message) continue;

      const outbound = m.from?.id === owner;

      if (
        await ingest(acc.id, {
          kind: 'dm',
          thread: customer.id,
          customerId: customer.id,
          customerName: customer.name ?? customer.username ?? null,
          context: null,
          mid: m.id,
          direction: outbound ? 'outbound' : 'inbound',
          body: m.message,
          author: m.from?.name ?? m.from?.username ?? null,
          sentAt: new Date(m.created_time),
        })
      )
        imported++;
    }
  }

  // Comments on recent posts / media
  const posts: Json = await graph(`${owner}/${isIg ? 'media' : 'feed'}`, token, {
    query: {
      limit: '8',
      fields: isIg
        ? 'id,caption,comments.limit(25){id,text,username,from,timestamp}'
        : 'id,message,comments.limit(25){id,message,from,created_time}',
    },
  }).catch(() => ({ data: [] }));

  for (const p of posts.data ?? []) {
    const context = String(p.caption ?? p.message ?? '').slice(0, 140) || null;

    for (const c of p.comments?.data ?? []) {
      const text = c.text ?? c.message;

      if (!c.id || !text) continue;

      const fromId = c.from?.id;

      if (
        await ingest(acc.id, {
          kind: 'comment',
          thread: c.id,
          customerId: fromId ?? null,
          customerName: c.from?.name ?? c.username ?? c.from?.username ?? null,
          context,
          mid: c.id,
          direction: fromId === owner ? 'outbound' : 'inbound',
          body: text,
          author: c.from?.name ?? c.username ?? null,
          sentAt: new Date(c.timestamp ?? c.created_time),
        })
      )
        imported++;
    }
  }

  return { imported };
}
