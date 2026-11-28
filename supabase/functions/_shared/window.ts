export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Meta's customer-service window: free-form replies are allowed only within 24h of the customer's last message. */
export function replyWindowOpen(
  lastInboundAt: string | number | Date | null | undefined,
  now = Date.now(),
): boolean {
  if (!lastInboundAt) return false;

  const t = new Date(lastInboundAt).getTime();

  return Number.isFinite(t) && t <= now && now - t < REPLY_WINDOW_MS;
}

export function windowRemainingMs(
  lastInboundAt: string | number | Date | null | undefined,
  now = Date.now(),
): number {
  if (!lastInboundAt) return 0;

  const t = new Date(lastInboundAt).getTime();

  return Number.isFinite(t) ? Math.max(0, REPLY_WINDOW_MS - (now - t)) : 0;
}
