import { supabase } from './supabase';

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public body?: unknown,
    /** Seconds until the caller may retry; only set on rate-limited (429) responses. */
    public retryAfter?: number,
  ) {
    super(message);
  }

  get isRateLimited() {
    return this.status === 429;
  }
}

/** Invoke an Edge Function; surface the server's JSON `error` message instead of a generic one. */
export async function invoke<T = unknown>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    // FunctionsHttpError carries the Response; non-2xx JSON bodies hold our message.
    const res = (error as { context?: Response }).context;
    let message = error.message,
      parsed: unknown;

    try {
      parsed = await res?.clone().json();
      message = (parsed as { error?: string })?.error ?? message;
    } catch {
      /* keep generic message */
    }

    throw new ApiError(message, res?.status, parsed, readRetryAfter(res, parsed));
  }

  if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) {
    throw new ApiError(String((data as { error: string }).error));
  }

  return data as T;
}

/** Retry-After from the response header, falling back to the JSON body. */
function readRetryAfter(res: Response | undefined, body: unknown): number | undefined {
  const header = Number(res?.headers.get('retry-after'));

  if (Number.isFinite(header) && header > 0) return header;

  const fromBody = Number((body as { retryAfter?: number } | undefined)?.retryAfter);

  return Number.isFinite(fromBody) && fromBody > 0 ? fromBody : undefined;
}

/** User-facing message for any thrown value. Rate limits get a friendlier, specific wording. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError && e.isRateLimited) {
    return e.retryAfter
      ? `You're going a little fast. Please wait ${e.retryAfter}s and try again.`
      : "You're going a little fast. Please wait a moment and try again.";
  }

  return e instanceof Error ? e.message : 'Something went wrong';
}
