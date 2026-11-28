import { describe, expect, it } from 'vitest';
import { getReplyBlockedReason } from '@/pages/inbox/utils/replyBlockedReason';
import { formatRemaining, relativeTime } from '@/lib/time';
import { initials } from '@/lib/text';
import { ApiError, errorMessage } from '@/lib/api';
import type { Account, Conversation } from '@/types';

const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

const account = { id: 'a1', status: 'connected' } as Account;

function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    kind: 'dm',
    last_inbound_at: hoursAgo(1),
    has_uncertain_send: false,
    ...overrides,
  } as Conversation;
}

describe('getReplyBlockedReason', () => {
  const base = { canReply: true, account, now: NOW };

  it('allows a reply inside the 24h window', () => {
    expect(getReplyBlockedReason({ ...base, conversation: conversation() })).toBe('');
  });

  it('blocks read-only roles first', () => {
    const reason = getReplyBlockedReason({
      ...base,
      canReply: false,
      conversation: conversation(),
    });

    expect(reason).toMatch(/read-only/i);
  });

  it('blocks a disconnected channel', () => {
    const reason = getReplyBlockedReason({
      ...base,
      account: { ...account, status: 'needs_reauth' },
      conversation: conversation(),
    });

    expect(reason).toMatch(/disconnected/i);
  });

  it('blocks while a previous send is unconfirmed', () => {
    const reason = getReplyBlockedReason({
      ...base,
      conversation: conversation({ has_uncertain_send: true }),
    });

    expect(reason).toMatch(/could not be confirmed/i);
  });

  it('blocks DMs once the 24h window has closed, but never comments', () => {
    const stale = hoursAgo(30);

    expect(
      getReplyBlockedReason({ ...base, conversation: conversation({ last_inbound_at: stale }) }),
    ).toMatch(/24-hour/);
    expect(
      getReplyBlockedReason({
        ...base,
        conversation: conversation({ kind: 'comment', last_inbound_at: stale }),
      }),
    ).toBe('');
  });
});

describe('time helpers', () => {
  it('relativeTime buckets', () => {
    expect(relativeTime(NOW - 10_000, NOW)).toBe('Just now');
    expect(relativeTime(NOW - 5 * 60_000, NOW)).toBe('5m');
    expect(relativeTime(NOW - 3 * 3_600_000, NOW)).toBe('3h');
    expect(relativeTime(NOW - 2 * 86_400_000, NOW)).toBe('2d');
  });

  it('formatRemaining', () => {
    expect(formatRemaining(5 * 3_600_000 + 12 * 60_000)).toBe('5h 12m');
    expect(formatRemaining(42 * 60_000)).toBe('42m');
  });

  it('initials', () => {
    expect(initials('Maya Fernando')).toBe('MF');
    expect(initials('  ')).toBe('?');
    expect(initials('single')).toBe('S');
  });
});

describe('errorMessage', () => {
  it('words rate limits specifically and includes the wait time', () => {
    const limited = new ApiError('Too many requests. Try again in 42s.', 429, undefined, 42);

    expect(limited.isRateLimited).toBe(true);
    expect(errorMessage(limited)).toBe(
      "You're going a little fast. Please wait 42s and try again.",
    );
  });

  it('falls back gracefully without a Retry-After value', () => {
    expect(errorMessage(new ApiError('x', 429))).toMatch(/wait a moment/i);
  });

  it('passes ordinary errors through unchanged', () => {
    expect(errorMessage(new ApiError('Reconnect this channel', 400))).toBe(
      'Reconnect this channel',
    );
    expect(errorMessage('weird')).toBe('Something went wrong');
  });
});
