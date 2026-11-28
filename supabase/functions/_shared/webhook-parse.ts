// Pure parser: Meta webhook payload -> normalized events. No I/O, fully unit-tested.
export type Platform = 'facebook' | 'instagram' | 'whatsapp';

export interface NormalizedEvent {
  platform: Platform;
  /** Page ID (facebook), IG business account ID (instagram) or phone_number_id (whatsapp). */
  ownerId: string;
  kind: 'dm' | 'comment';
  thread: string;
  customerId: string | null;
  customerName: string | null;
  externalMessageId: string;
  direction: 'inbound' | 'outbound';
  body: string;
  sentAt: Date;
  context: string | null;
}

// deno-lint-ignore no-explicit-any
type Json = any;

const ms = (t: unknown): Date => {
  const n = Number(t);

  if (!Number.isFinite(n) || n <= 0) return new Date();

  // Webhooks use seconds (WA, comments) or milliseconds (messaging). Disambiguate by magnitude.
  return new Date(n < 1e11 ? n * 1000 : n);
};

function parseMessaging(platform: 'facebook' | 'instagram', entry: Json, out: NormalizedEvent[]) {
  for (const ev of entry.messaging ?? []) {
    const m = ev.message;

    if (!m?.mid) continue; // delivery/read receipts, postbacks: ignored

    const isEcho = Boolean(m.is_echo) || ev.sender?.id === entry.id;
    const customer = isEcho ? ev.recipient?.id : ev.sender?.id;

    if (!customer) continue;

    const attachmentOnly = !m.text && (m.attachments?.length ?? 0) > 0;

    out.push({
      platform,
      ownerId: String(entry.id),
      kind: 'dm',
      thread: String(customer),
      customerId: String(customer),
      customerName: null,
      externalMessageId: String(m.mid),
      direction: isEcho ? 'outbound' : 'inbound',
      body: m.text ?? (attachmentOnly ? `[${m.attachments[0]?.type ?? 'attachment'}]` : ''),
      sentAt: ms(ev.timestamp),
      context: null,
    });
  }
}

export function parseWebhook(payload: Json): NormalizedEvent[] {
  const out: NormalizedEvent[] = [];

  for (const entry of payload?.entry ?? []) {
    if (payload.object === 'page') {
      parseMessaging('facebook', entry, out);

      for (const ch of entry.changes ?? []) {
        const v = ch.value ?? {};

        if (ch.field !== 'feed' || v.item !== 'comment' || v.verb !== 'add' || !v.comment_id)
          continue;

        const fromPage = v.from?.id === entry.id;
        // parent_id equals the post id for top-level comments; otherwise it is the parent comment.
        const thread = v.parent_id && v.parent_id !== v.post_id ? v.parent_id : v.comment_id;

        out.push({
          platform: 'facebook',
          ownerId: String(entry.id),
          kind: 'comment',
          thread: String(thread),
          customerId: v.from?.id ? String(v.from.id) : null,
          customerName: v.from?.name ?? null,
          externalMessageId: String(v.comment_id),
          direction: fromPage ? 'outbound' : 'inbound',
          body: v.message ?? '',
          sentAt: ms(v.created_time ?? entry.time),
          context: v.post_id ? `Post ${v.post_id}` : null,
        });
      }
    } else if (payload.object === 'instagram') {
      parseMessaging('instagram', entry, out);

      for (const ch of entry.changes ?? []) {
        const v = ch.value ?? {};

        if (ch.field !== 'comments' || !v.id) continue;

        const fromOwner = v.from?.id === entry.id;

        out.push({
          platform: 'instagram',
          ownerId: String(entry.id),
          kind: 'comment',
          thread: String(v.parent_id ?? v.id),
          customerId: v.from?.id ? String(v.from.id) : null,
          customerName: v.from?.username ?? null,
          externalMessageId: String(v.id),
          direction: fromOwner ? 'outbound' : 'inbound',
          body: v.text ?? '',
          sentAt: ms(entry.time),
          context: v.media?.id ? `Media ${v.media.id}` : null,
        });
      }
    } else if (payload.object === 'whatsapp_business_account') {
      for (const ch of entry.changes ?? []) {
        const v = ch.value ?? {};

        if (ch.field !== 'messages' || !v.metadata?.phone_number_id) continue;

        for (const m of v.messages ?? []) {
          const name = v.contacts?.find((c: Json) => c.wa_id === m.from)?.profile?.name ?? null;

          out.push({
            platform: 'whatsapp',
            ownerId: String(v.metadata.phone_number_id),
            kind: 'dm',
            thread: String(m.from),
            customerId: String(m.from),
            customerName: name,
            externalMessageId: String(m.id),
            direction: 'inbound',
            body:
              m.text?.body ??
              m.button?.text ??
              m.interactive?.button_reply?.title ??
              `[${m.type ?? 'message'}]`,
            sentAt: ms(m.timestamp),
            context: null,
          });
        }
      }
    }
  }

  return out;
}
