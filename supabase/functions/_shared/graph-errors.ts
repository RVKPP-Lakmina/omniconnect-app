// Pure Graph API error classification (testable without network).
export type ProviderErrorKind =
  'rejected' | 'ambiguous' | 'auth' | 'rate' | 'window' | 'permission';

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly kind: ProviderErrorKind,
    public readonly code?: number,
    public readonly status?: number,
  ) {
    super(message);
  }
  /** True when we cannot know whether Meta processed the request (timeout / 5xx / network). */
  get ambiguous() {
    return this.kind === 'ambiguous';
  }
}

// deno-lint-ignore no-explicit-any
export function classifyGraphError(status: number, body: any): ProviderError {
  const err = body?.error ?? {};
  const code: number | undefined = err.code;
  const sub: number | undefined = err.error_subcode;

  if (status >= 500)
    return new ProviderError(
      'Meta had a server problem. The message may or may not have been delivered.',
      'ambiguous',
      code,
      status,
    );

  if (code === 190 || status === 401)
    return new ProviderError(
      'Authorization expired or was revoked. Reconnect this channel.',
      'auth',
      code,
      status,
    );

  if (
    code === 4 ||
    code === 17 ||
    code === 32 ||
    code === 613 ||
    code === 80007 ||
    status === 429
  ) {
    return new ProviderError('Meta rate limit reached. Try again shortly.', 'rate', code, status);
  }

  if (code === 551 || sub === 2018278 || sub === 2534022 || code === 131047) {
    return new ProviderError(
      'The 24-hour reply window is closed for this customer.',
      'window',
      code,
      status,
    );
  }

  if (code === 10 || (code !== undefined && code >= 200 && code <= 299)) {
    return new ProviderError(
      'Missing permission. Reconnect and approve all requested permissions.',
      'permission',
      code,
      status,
    );
  }

  return new ProviderError(
    err.message
      ? `Meta rejected the request: ${err.message}`
      : `Meta rejected the request (${status}).`,
    'rejected',
    code,
    status,
  );
}
