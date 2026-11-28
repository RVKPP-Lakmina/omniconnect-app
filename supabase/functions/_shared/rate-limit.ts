import { db } from './db.ts';
import { RateLimitError } from './http.ts';
import type { LimitRule } from './limits.ts';

interface RateLimitResult {
  allowed: boolean;
  retry_after: number;
}

/**
 * Counts one call against `rule` for this user + workspace and throws a `RateLimitError` (HTTP 429
 * with Retry-After) when they are over it.
 *
 * Call it AFTER authentication so anonymous traffic can never spend a real user's budget.
 *
 * Fails open: if the counter itself is unavailable we log and let the request through, because an
 * outage in the limiter should not take sending down with it.
 */
export async function enforceRateLimit(
  endpoint: string,
  userId: string,
  workspaceId: string | null,
  rule: LimitRule,
): Promise<void> {
  const { data, error } = await db.rpc('check_rate_limit', {
    p_key: `${endpoint}:${workspaceId ?? '-'}:${userId}`,
    p_limit: rule.limit,
    p_window_seconds: rule.windowSeconds,
  });

  if (error) {
    console.error('rate limit check failed (allowing request):', error.message);

    return;
  }

  const result = data as RateLimitResult;

  if (!result.allowed) throw new RateLimitError(result.retry_after);
}
