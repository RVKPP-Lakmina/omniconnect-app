import { classifyGraphError, ProviderError } from './graph-errors.ts';

export { ProviderError } from './graph-errors.ts';

export const graphVersion = () => Deno.env.get('META_GRAPH_VERSION') ?? 'v23.0';
export const graphUrl = (path: string) =>
  `https://graph.facebook.com/${graphVersion()}/${path.replace(/^\//, '')}`;

export interface GraphOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  timeoutMs?: number;
  query?: Record<string, string>;
}

/**
 * Call the Graph API with a bearer token (never in the URL, so it cannot leak into logs).
 * A timeout / network failure on a POST is AMBIGUOUS: the request may have been processed.
 */
// deno-lint-ignore no-explicit-any
export async function graph<T = any>(
  path: string,
  token: string,
  opts: GraphOptions = {},
): Promise<T> {
  const url = new URL(graphUrl(path));

  for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);

  let res: Response;

  try {
    res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15000),
    });
  } catch {
    throw new ProviderError(
      'Meta did not respond in time. The request may have been processed.',
      opts.method === 'POST' ? 'ambiguous' : 'rejected',
    );
  }

  const body = await res.json().catch(() => ({}));

  if (!res.ok || body?.error) throw classifyGraphError(res.status, body);

  return body as T;
}

/** Token-less variant for the OAuth code exchange (client_secret travels server-to-server only). */
// deno-lint-ignore no-explicit-any
export async function graphPublic<T = any>(
  path: string,
  query: Record<string, string>,
): Promise<T> {
  const url = new URL(graphUrl(path));

  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);

  let res: Response;

  try {
    res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch {
    throw new ProviderError('Meta did not respond. Try again.', 'rejected');
  }

  const body = await res.json().catch(() => ({}));

  if (!res.ok || body?.error) throw classifyGraphError(res.status, body);

  return body as T;
}
