import { db, ok, one, saveToken } from './db.ts';
import type { Platform } from './webhook-parse.ts';

export interface ConnectInput {
  workspaceId: string;
  userId: string;
  platform: Platform;
  externalId: string;
  displayName: string;
  handle?: string | null;
  avatarUrl?: string | null;
  mode: 'oauth' | 'embedded_signup' | 'sandbox';
  token: string;
  scopes: string[];
  pageId?: string | null;
  wabaId?: string | null;
  metaUserId?: string | null;
  tokenExpiresAt?: Date | null;
}

/**
 * Upsert the public-safe account row and store the token in Vault. Re-connecting replaces the old
 * Vault secret so stale tokens never linger.
 */
export async function connectAccount(i: ConnectInput): Promise<string> {
  const account = one(
    await db
      .from('connected_accounts')
      .upsert(
        {
          workspace_id: i.workspaceId,
          platform: i.platform,
          external_id: i.externalId,
          display_name: i.displayName,
          handle: i.handle ?? null,
          avatar_url: i.avatarUrl ?? null,
          mode: i.mode,
          status: 'connected',
          connected_by: i.userId,
          meta_user_id: i.metaUserId ?? null,
          token_expires_at: i.tokenExpiresAt?.toISOString() ?? null,
        },
        { onConflict: 'workspace_id,platform,external_id' },
      )
      .select('id')
      .single(),
  );
  const old = ok(
    await db
      .from('channel_credentials')
      .select('token_secret_id')
      .eq('account_id', account.id)
      .maybeSingle(),
  );
  const secretId = await saveToken(i.token, `${i.platform}:${i.externalId}`);

  ok(
    await db.from('channel_credentials').upsert({
      account_id: account.id,
      workspace_id: i.workspaceId,
      token_secret_id: secretId,
      scopes: i.scopes,
      page_id: i.pageId ?? null,
      waba_id: i.wabaId ?? null,
      updated_at: new Date().toISOString(),
    }),
  );

  if (old?.token_secret_id) await db.rpc('delete_secret', { p_id: old.token_secret_id });

  return account.id as string;
}

/** Remove an account's credentials (Vault + row) and mark it disconnected. */
export async function disconnectAccount(accountId: string, remove = false) {
  const cred = ok(
    await db
      .from('channel_credentials')
      .select('token_secret_id')
      .eq('account_id', accountId)
      .maybeSingle(),
  );

  if (cred?.token_secret_id) await db.rpc('delete_secret', { p_id: cred.token_secret_id });

  ok(await db.from('channel_credentials').delete().eq('account_id', accountId));

  if (remove) ok(await db.from('connected_accounts').delete().eq('id', accountId));
  else
    ok(await db.from('connected_accounts').update({ status: 'disconnected' }).eq('id', accountId));
}
