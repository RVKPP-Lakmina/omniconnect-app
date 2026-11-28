// A tiny in-memory counter with no I/O and no Deno globals (so it is unit-testable in Node).
//
// It is BEST EFFORT: Edge Function isolates are short-lived and not shared, so each isolate keeps its
// own counts. That is exactly right for its one job, cheaply shedding obvious floods before any
// database work, and wrong for anything that must be exact (use `check_rate_limit` for those).

interface Entry {
  hits: number;
  resetAt: number;
}

const MAX_TRACKED_KEYS = 5000;

export class MemoryRateLimiter {
  private entries = new Map<string, Entry>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  /** True when `key` has already used up its budget in the current window. Does not count a hit. */
  isLimited(key: string, now = Date.now()): boolean {
    const entry = this.entries.get(key);

    return Boolean(entry && entry.resetAt > now && entry.hits >= this.limit);
  }

  /** Records one hit and returns the current count in the window. */
  hit(key: string, now = Date.now()): number {
    this.prune(now);

    const entry = this.entries.get(key);

    if (!entry || entry.resetAt <= now) {
      this.entries.set(key, { hits: 1, resetAt: now + this.windowMs });

      return 1;
    }

    entry.hits += 1;

    return entry.hits;
  }

  /** Seconds until `key` gets a fresh window (at least 1). */
  retryAfterSeconds(key: string, now = Date.now()): number {
    const entry = this.entries.get(key);

    return entry ? Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) : 1;
  }

  private prune(now: number) {
    if (this.entries.size < MAX_TRACKED_KEYS) return;

    for (const [key, entry] of this.entries) {
      if (entry.resetAt <= now) this.entries.delete(key);
    }

    // Still full of live entries: drop the oldest so memory stays bounded under a flood.
    while (this.entries.size >= MAX_TRACKED_KEYS) {
      const oldest = this.entries.keys().next().value;

      if (oldest === undefined) break;

      this.entries.delete(oldest);
    }
  }
}
