import { createClient } from 'npm:@supabase/supabase-js@2';

export const env = (key: string): string => {
  const v = Deno.env.get(key);

  if (!v) throw new Error(`Server setup required: missing secret ${key}`);

  return v;
};

/** service_role client. Edge Functions only; this key never reaches the browser. */
export const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});

export function ok<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);

  return res.data;
}

/** Like ok(), but for `.single()` queries: a missing row is an error, so the result is never null. */
export function one<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);

  if (res.data === null || res.data === undefined) throw new Error('Record not found');

  return res.data as NonNullable<T>;
}

export const callbackUrl = () => `${env('SUPABASE_URL')}/functions/v1/oauth-callback`;

/** Tokens are written to / read from Supabase Vault through service_role-only RPCs. */
export async function saveToken(plain: string, label: string): Promise<string> {
  return ok(await db.rpc('store_secret', { p_secret: plain, p_name: label })) as string;
}

export async function loadToken(secretId: string): Promise<string> {
  const t = ok(await db.rpc('read_secret', { p_id: secretId })) as string | null;

  if (!t) throw new Error('Credential not found. Reconnect this channel.');

  return t;
}
