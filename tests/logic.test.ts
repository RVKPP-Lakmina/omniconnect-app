import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  parseSignedRequest,
  randomToken,
  sha256Hex,
  timingSafeEqual,
  verifyMetaSignature,
} from '../supabase/functions/_shared/crypto';
import { replyWindowOpen, REPLY_WINDOW_MS } from '../supabase/functions/_shared/window';
import { classifyGraphError } from '../supabase/functions/_shared/graph-errors';
import { parseWebhook } from '../supabase/functions/_shared/webhook-parse';
import { MemoryRateLimiter } from '../supabase/functions/_shared/memory-limit';
import { LIMITS, WEBHOOK_BAD_SIGNATURE_LIMIT } from '../supabase/functions/_shared/limits';

const SECRET = 'app-secret';
const sign = (raw: string, secret = SECRET) =>
  'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');

describe('x-hub-signature-256', () => {
  const raw = '{"object":"page","entry":[{"id":"1"}]}';

  it('accepts a valid signature over the raw body', async () =>
    expect(await verifyMetaSignature(raw, sign(raw), SECRET)).toBe(true));
  it('rejects a tampered body', async () =>
    expect(await verifyMetaSignature(raw + ' ', sign(raw), SECRET)).toBe(false));
  it('rejects re-serialized JSON (raw bytes matter)', async () =>
    expect(
      await verifyMetaSignature(JSON.stringify(JSON.parse(raw), null, 2), sign(raw), SECRET),
    ).toBe(false));
  it('rejects a wrong secret, missing header, bad prefix and malformed hex', async () => {
    expect(await verifyMetaSignature(raw, sign(raw, 'other'), SECRET)).toBe(false);
    expect(await verifyMetaSignature(raw, null, SECRET)).toBe(false);
    expect(await verifyMetaSignature(raw, sign(raw).replace('sha256=', 'sha1='), SECRET)).toBe(
      false,
    );
    expect(await verifyMetaSignature(raw, 'sha256=zz', SECRET)).toBe(false);
  });
});

describe('helpers', () => {
  it('timingSafeEqual', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });
  it('randomToken is 256-bit and unique; sha256Hex is stable', async () => {
    expect(randomToken()).toMatch(/^[0-9a-f]{64}$/);
    expect(randomToken()).not.toBe(randomToken());
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
  it('parseSignedRequest verifies and decodes Meta signed_request', async () => {
    const payload = Buffer.from(JSON.stringify({ user_id: '42' })).toString('base64url');
    const sig = createHmac('sha256', SECRET).update(payload).digest('base64url');

    expect(await parseSignedRequest(`${sig}.${payload}`, SECRET)).toEqual({ user_id: '42' });
    expect(await parseSignedRequest(`${sig}.${payload}`, 'wrong')).toBeNull();
    expect(await parseSignedRequest('garbage', SECRET)).toBeNull();
  });
});

describe('24-hour window', () => {
  const now = Date.now();

  it('open inside 24h, closed at/after 24h, closed when unknown or in the future', () => {
    expect(replyWindowOpen(now - 3600_000, now)).toBe(true);
    expect(replyWindowOpen(now - REPLY_WINDOW_MS + 1000, now)).toBe(true);
    expect(replyWindowOpen(now - REPLY_WINDOW_MS, now)).toBe(false);
    expect(replyWindowOpen(now - REPLY_WINDOW_MS - 1, now)).toBe(false);
    expect(replyWindowOpen(null, now)).toBe(false);
    expect(replyWindowOpen('garbage', now)).toBe(false);
    expect(replyWindowOpen(now + 60_000, now)).toBe(false);
  });
});

describe('Graph error classification', () => {
  it('5xx is ambiguous (never auto-resend)', () =>
    expect(classifyGraphError(503, {}).ambiguous).toBe(true));
  it('4xx is a definite rejection, not ambiguous', () =>
    expect(classifyGraphError(400, { error: { code: 100, message: 'bad' } }).ambiguous).toBe(
      false,
    ));
  it('maps token, rate, permission and window errors', () => {
    expect(classifyGraphError(400, { error: { code: 190 } }).kind).toBe('auth');
    expect(classifyGraphError(400, { error: { code: 4 } }).kind).toBe('rate');
    expect(classifyGraphError(403, { error: { code: 200 } }).kind).toBe('permission');
    expect(classifyGraphError(400, { error: { code: 10 } }).kind).toBe('permission');
    expect(classifyGraphError(400, { error: { code: 551, error_subcode: 2018278 } }).kind).toBe(
      'window',
    );
  });
});

describe('webhook parsing', () => {
  it('Messenger inbound + echo (echo becomes outbound on the customer thread)', () => {
    const ev = parseWebhook({
      object: 'page',
      entry: [
        {
          id: 'PAGE',
          messaging: [
            {
              sender: { id: 'U1' },
              recipient: { id: 'PAGE' },
              timestamp: 1_700_000_000_000,
              message: { mid: 'm1', text: 'hi' },
            },
            {
              sender: { id: 'PAGE' },
              recipient: { id: 'U1' },
              timestamp: 1_700_000_001_000,
              message: { mid: 'm2', text: 'hello', is_echo: true },
            },
            { sender: { id: 'U1' }, recipient: { id: 'PAGE' }, delivery: { watermark: 1 } },
          ],
        },
      ],
    });

    expect(ev.map((e) => [e.direction, e.thread, e.externalMessageId])).toEqual([
      ['inbound', 'U1', 'm1'],
      ['outbound', 'U1', 'm2'],
    ]);
  });
  it('Facebook comment: top-level vs reply thread, page-authored is outbound', () => {
    const ev = parseWebhook({
      object: 'page',
      entry: [
        {
          id: 'PAGE',
          changes: [
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'c1',
                post_id: 'p1',
                parent_id: 'p1',
                message: 'nice',
                from: { id: 'U1', name: 'Ann' },
                created_time: 1_700_000_000,
              },
            },
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'c2',
                post_id: 'p1',
                parent_id: 'c1',
                message: 'thanks',
                from: { id: 'PAGE', name: 'Brand' },
                created_time: 1_700_000_100,
              },
            },
            { field: 'feed', value: { item: 'comment', verb: 'remove', comment_id: 'c3' } },
            { field: 'feed', value: { item: 'post', verb: 'add' } },
          ],
        },
      ],
    });

    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({
      kind: 'comment',
      thread: 'c1',
      direction: 'inbound',
      customerName: 'Ann',
    });
    expect(ev[1]).toMatchObject({ thread: 'c1', direction: 'outbound' });
  });
  it('Instagram comment and DM', () => {
    const ev = parseWebhook({
      object: 'instagram',
      entry: [
        {
          id: 'IG',
          time: 1_700_000_000,
          messaging: [
            {
              sender: { id: 'S1' },
              recipient: { id: 'IG' },
              timestamp: 1_700_000_000_000,
              message: { mid: 'im1', text: 'yo' },
            },
          ],
          changes: [
            {
              field: 'comments',
              value: {
                id: 'ic1',
                text: 'cool',
                from: { id: 'S2', username: 'bob' },
                media: { id: 'M1' },
              },
            },
          ],
        },
      ],
    });

    expect(ev.map((e) => [e.kind, e.thread])).toEqual([
      ['dm', 'S1'],
      ['comment', 'ic1'],
    ]);
    expect(ev[1].customerName).toBe('bob');
  });
  it('WhatsApp text message resolves phone_number_id owner and contact name', () => {
    const [e] = parseWebhook({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'WABA',
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: 'PN1' },
                contacts: [{ wa_id: '9477', profile: { name: 'Nimal' } }],
                messages: [
                  {
                    id: 'wamid.X',
                    from: '9477',
                    timestamp: '1700000000',
                    type: 'text',
                    text: { body: 'hello' },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(e).toMatchObject({
      platform: 'whatsapp',
      ownerId: 'PN1',
      thread: '9477',
      customerName: 'Nimal',
      body: 'hello',
      externalMessageId: 'wamid.X',
    });
    expect(e.sentAt.getTime()).toBe(1_700_000_000_000);
  });
  it('ignores status-only WhatsApp events and unknown objects', () => {
    expect(
      parseWebhook({
        object: 'whatsapp_business_account',
        entry: [
          {
            changes: [
              {
                field: 'messages',
                value: { metadata: { phone_number_id: 'PN1' }, statuses: [{}] },
              },
            ],
          },
        ],
      }),
    ).toEqual([]);
    expect(parseWebhook({ object: 'user', entry: [] })).toEqual([]);
  });
});

describe('MemoryRateLimiter (webhook forged-request shedding)', () => {
  const T0 = 1_000_000;

  it('limits a key once it has used its budget, then recovers after the window', () => {
    const limiter = new MemoryRateLimiter(3, 60_000);

    expect(limiter.isLimited('ip', T0)).toBe(false);

    for (let i = 0; i < 3; i++) limiter.hit('ip', T0);

    expect(limiter.isLimited('ip', T0 + 1000)).toBe(true);
    expect(limiter.retryAfterSeconds('ip', T0 + 1000)).toBe(59);
    expect(limiter.isLimited('ip', T0 + 60_001)).toBe(false);
  });

  it('tracks keys independently and never counts on isLimited()', () => {
    const limiter = new MemoryRateLimiter(1, 60_000);

    limiter.hit('a', T0);
    limiter.isLimited('b', T0);
    limiter.isLimited('b', T0);

    expect(limiter.isLimited('a', T0)).toBe(true);
    expect(limiter.isLimited('b', T0)).toBe(false);
  });

  it('keeps memory bounded under a flood of distinct keys', () => {
    const limiter = new MemoryRateLimiter(1, 60_000);

    for (let i = 0; i < 12_000; i++) limiter.hit(`ip-${i}`, T0);

    // Oldest entries are evicted, newest are still tracked.
    expect(limiter.isLimited('ip-11999', T0)).toBe(true);
    expect(limiter.isLimited('ip-0', T0)).toBe(false);
  });
});

describe('rate limit rules', () => {
  it('every rule is a positive limit over a positive window', () => {
    for (const rule of [...Object.values(LIMITS), WEBHOOK_BAD_SIGNATURE_LIMIT]) {
      expect(rule.limit).toBeGreaterThan(0);
      expect(rule.windowSeconds).toBeGreaterThan(0);
    }
  });

  it('sync is throttled harder than sending (it fans out to many Graph calls)', () => {
    const perMinute = (r: { limit: number; windowSeconds: number }) =>
      (r.limit / r.windowSeconds) * 60;

    expect(perMinute(LIMITS.syncChannel)).toBeLessThan(perMinute(LIMITS.sendReply));
  });
});
