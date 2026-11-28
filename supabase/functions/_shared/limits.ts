// One place to tune every limit. Each rule is "at most `limit` calls per `windowSeconds`" for a
// given user in a given workspace.
export interface LimitRule {
  limit: number;
  windowSeconds: number;
}

export const LIMITS = {
  /** Sending to real customers: generous for a busy agent, tight enough to stop a runaway script. */
  sendReply: { limit: 30, windowSeconds: 60 },
  /** History sync hits several Graph endpoints per call, so it is the most expensive action. */
  syncChannel: { limit: 5, windowSeconds: 60 },
  /** Starting Meta OAuth creates a server-side state row each time. */
  oauthStart: { limit: 10, windowSeconds: 600 },
  /** Code exchange / sandbox validation call Graph with real credentials. */
  whatsappConnect: { limit: 5, windowSeconds: 600 },
  /** Reading and confirming a staged Page selection. */
  assetSelection: { limit: 10, windowSeconds: 600 },
} satisfies Record<string, LimitRule>;

/** Forged or malformed webhook requests allowed per client IP per minute (in-memory, best effort). */
export const WEBHOOK_BAD_SIGNATURE_LIMIT: LimitRule = { limit: 30, windowSeconds: 60 };
