import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { asService, asUser, freshDb, seedUser } from './helpers/db';

let db: PGlite;

interface LimitResult {
  allowed: boolean;
  remaining: number;
  retry_after: number;
  limit: number;
}

const hit = (key: string, limit: number, windowSeconds: number) =>
  asService(db, async () => {
    const result = await db.query<{ check_rate_limit: LimitResult }>(
      `select public.check_rate_limit($1, $2, $3)`,
      [key, limit, windowSeconds],
    );

    return result.rows[0].check_rate_limit;
  });

beforeAll(async () => {
  db = await freshDb();
});

describe('check_rate_limit', () => {
  it('allows up to the limit, then blocks and reports when to retry', async () => {
    const results = [];

    for (let i = 0; i < 5; i++) results.push(await hit('send:ws:user-a', 3, 60));

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0, 0]);
    expect(results[3].retry_after).toBeGreaterThanOrEqual(1);
    expect(results[3].retry_after).toBeLessThanOrEqual(60);
  });

  it('counts each key independently', async () => {
    await hit('send:ws:user-b', 1, 60);

    const blocked = await hit('send:ws:user-b', 1, 60);
    const otherUser = await hit('send:ws:user-c', 1, 60);

    expect(blocked.allowed).toBe(false);
    expect(otherUser.allowed).toBe(true);
  });

  it('counts correctly under a burst of rapid hits', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => hit('burst:ws:user-d', 4, 60)),
    );

    expect(results.filter((r) => r.allowed)).toHaveLength(4);
  });

  it('starts a fresh window once the previous one has elapsed', async () => {
    expect((await hit('window:ws:user-e', 1, 1)).allowed).toBe(true);
    expect((await hit('window:ws:user-e', 1, 1)).allowed).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 1100));

    expect((await hit('window:ws:user-e', 1, 1)).allowed).toBe(true);
  });

  it('rejects nonsensical configuration', async () => {
    await expect(hit('bad', 0, 60)).rejects.toThrow(/Invalid rate limit/);
    await expect(hit('bad', 5, 0)).rejects.toThrow(/Invalid rate limit/);
  });
});

describe('rate limiter access control', () => {
  it('is unreachable for signed-in users and anon (server-only)', async () => {
    const userId = await seedUser(db, 'limiter@x.test');

    await asUser(db, userId, async () => {
      await expect(db.query(`select * from public.rate_limits`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select public.check_rate_limit('x', 1, 60)`)).rejects.toThrow(
        /permission denied/i,
      );
    });

    await db.exec('set role anon');

    try {
      await expect(db.query(`select * from public.rate_limits`)).rejects.toThrow(
        /permission denied/i,
      );
    } finally {
      await db.exec('reset role');
    }
  });

  it('has RLS enabled', async () => {
    const result = await db.query<{ relrowsecurity: boolean }>(
      `select relrowsecurity from pg_class where relname = 'rate_limits'`,
    );

    expect(result.rows[0].relrowsecurity).toBe(true);
  });
});
