// Meta webhook endpoint (public: verify_jwt=false; authenticity comes from the HMAC signature).
//  GET  -> subscription challenge (constant-time verify-token compare)
//  POST -> raw-body HMAC-SHA256 check, two-layer dedupe (event hash + unique message key), ingest.
import { env } from '../_shared/db.ts';
import { sha256Hex, timingSafeEqual, verifyMetaSignature } from '../_shared/crypto.ts';
import { WEBHOOK_BAD_SIGNATURE_LIMIT } from '../_shared/limits.ts';
import { MemoryRateLimiter } from '../_shared/memory-limit.ts';
import { ingestEvents } from '../_shared/webhook-ingest.ts';
import { parseWebhook } from '../_shared/webhook-parse.ts';
import { claimWebhookEvent, markEventFailed, markEventProcessed } from '../_shared/webhook-log.ts';

const MAX_BODY_BYTES = 2 * 1024 * 1024;

// Sheds repeated forged requests per client IP before any body is read. Best effort and per isolate
// (see memory-limit.ts); the real protection is the HMAC check itself.
const badSignatures = new MemoryRateLimiter(
  WEBHOOK_BAD_SIGNATURE_LIMIT.limit,
  WEBHOOK_BAD_SIGNATURE_LIMIT.windowSeconds * 1000,
);

function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();

  return req.headers.get('cf-connecting-ip') ?? forwarded ?? 'unknown';
}

const reply = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

/** Meta's subscription handshake: echo `hub.challenge` if the verify token matches. */
function handleVerification(url: URL): Response {
  const givenToken = url.searchParams.get('hub.verify_token') ?? '';
  const isSubscribe = url.searchParams.get('hub.mode') === 'subscribe';

  if (isSubscribe && timingSafeEqual(givenToken, env('META_VERIFY_TOKEN'))) {
    return reply(url.searchParams.get('hub.challenge') ?? '');
  }

  return reply('Verification failed', 403);
}

async function handleDelivery(req: Request): Promise<Response> {
  const caller = clientIp(req);

  if (badSignatures.isLimited(caller)) {
    return new Response('Too many requests', {
      status: 429,
      headers: { 'Retry-After': String(badSignatures.retryAfterSeconds(caller)) },
    });
  }

  // IMPORTANT: read the RAW text. Parsing first would change the bytes and break the signature.
  const raw = await req.text();

  if (raw.length > MAX_BODY_BYTES) return reply('Payload too large', 413);

  const signature = req.headers.get('x-hub-signature-256');

  if (!(await verifyMetaSignature(raw, signature, env('META_APP_SECRET')))) {
    badSignatures.hit(caller);

    return reply('Invalid signature', 401); // forged requests are never stored or processed
  }

  let payload;

  try {
    payload = JSON.parse(raw);
  } catch {
    return reply('Bad JSON', 400);
  }

  // Layer 1 dedupe: an identical redelivery that already completed is acknowledged and skipped.
  const event = await claimWebhookEvent(
    await sha256Hex(raw),
    String(payload.object ?? 'unknown'),
    payload,
  );

  if (event.alreadyHandled) return reply('EVENT_RECEIVED');

  try {
    // Layer 2 dedupe lives in the database: unique (account_id, external_message_id), so even an
    // event reprocessed after an earlier 500 can never create a duplicate message.
    const events = parseWebhook(payload);
    const workspaceIds = await ingestEvents(events);
    const deliveredAnywhere = events.length > 0 && workspaceIds.size > 0;
    const singleWorkspace = workspaceIds.size === 1 ? [...workspaceIds][0] : null;

    await markEventProcessed(
      event.id,
      deliveredAnywhere ? 'processed' : 'ignored',
      singleWorkspace,
    );

    return reply('EVENT_RECEIVED');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';

    console.error('webhook processing failed:', message);
    await markEventFailed(event.id, message);

    return reply('Processing failed; retry delivery', 500); // Meta retries; dedupe makes that safe
  }
}

Deno.serve((req) => {
  if (req.method === 'GET') return handleVerification(new URL(req.url));

  if (req.method === 'POST') return handleDelivery(req);

  return reply('Method not allowed', 405);
});
