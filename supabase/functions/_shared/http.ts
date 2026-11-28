export function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? 'http://localhost:5173',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    // Lets the browser read Retry-After on 429 responses.
    'Access-Control-Expose-Headers': 'retry-after',
    Vary: 'Origin',
  };
}

export const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(), 'Content-Type': 'application/json', ...extraHeaders },
  });

export class HttpError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Thrown when a caller exceeds an endpoint's rate limit. Becomes a 429 with a Retry-After header. */
export class RateLimitError extends HttpError {
  constructor(public retryAfterSeconds: number) {
    super(`Too many requests. Try again in ${retryAfterSeconds}s.`, 429);
  }
}

/** Wrap a handler: CORS preflight, POST-only, uniform JSON errors (never leaks stack traces or tokens). */
export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders() });

    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof RateLimitError) {
        return json({ error: e.message, retryAfter: e.retryAfterSeconds }, 429, {
          'Retry-After': String(e.retryAfterSeconds),
        });
      }

      if (e instanceof HttpError) return json({ error: e.message }, e.status);

      const msg = e instanceof Error ? e.message : 'Request failed';

      console.error('function error:', msg);

      return json({ error: msg }, 400);
    }
  };
}
