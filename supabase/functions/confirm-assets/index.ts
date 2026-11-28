// Step 3: the admin explicitly confirms WHICH Pages / IG accounts to connect. Only now are Page tokens
// fetched and stored (Vault), webhooks subscribed, and history synced.
import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { LIMITS } from '../_shared/limits.ts';
import { enforceRateLimit } from '../_shared/rate-limit.ts';
import { db, ok, loadToken } from '../_shared/db.ts';
import { graph } from '../_shared/graph.ts';
import { connectAccount } from '../_shared/accounts.ts';
import { syncAccount } from '../_shared/sync.ts';

const PAGE_FIELDS = 'messages,messaging_postbacks,feed';

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));
    const { user } = await requireMember(req, body.workspaceId, ['admin']);

    await enforceRateLimit('confirm-assets', user.id, body.workspaceId, LIMITS.assetSelection);

    const ids: string[] = Array.isArray(body.assetIds) ? body.assetIds.map(String) : [];

    if (!ids.length) throw new HttpError('Select at least one account to connect');

    const sel = ok(
      await db
        .from('pending_asset_selections')
        .select('*')
        .eq('id', body.selectionId)
        .maybeSingle(),
    );

    if (!sel || sel.workspace_id !== body.workspaceId || sel.user_id !== user.id)
      throw new HttpError('Selection not found. Start again.', 404);

    if (new Date(sel.expires_at) < new Date())
      throw new HttpError('Selection expired. Start again.');

    const userToken = await loadToken(sel.user_token_secret_id);
    const connected: string[] = [];
    const failed: { name: string; error: string }[] = [];

    for (const asset of sel.assets as Record<string, any>[]) {
      if (!ids.includes(asset.id)) continue; // only what the user ticked; never trust client-sent asset data

      try {
        // The Page access token derived from a long-lived user token does not expire.
        const page = await graph<{ access_token: string }>(asset.pageId, userToken, {
          query: { fields: 'access_token' },
        });

        await graph(`${asset.pageId}/subscribed_apps`, page.access_token, {
          method: 'POST',
          body: { subscribed_fields: PAGE_FIELDS.split(',') },
        });
        const isIg = sel.platform === 'instagram';
        const accountId = await connectAccount({
          workspaceId: sel.workspace_id,
          userId: user.id,
          platform: sel.platform,
          externalId: asset.id,
          displayName: isIg ? `@${asset.name}` : asset.name,
          handle: isIg ? asset.name : null,
          avatarUrl: asset.picture,
          mode: 'oauth',
          token: page.access_token,
          scopes: sel.granted_scopes,
          pageId: asset.pageId,
          metaUserId: asset.metaUserId,
        });

        connected.push(asset.name);
        // Best-effort first sync; a failure here must not undo a successful connection.
        await syncAccount({ id: accountId, platform: sel.platform, external_id: asset.id }).catch(
          (e) => console.error('initial sync:', e?.message),
        );
      } catch (e) {
        failed.push({ name: asset.name, error: e instanceof Error ? e.message : 'Failed' });
      }
    }

    // The user token has done its job; delete it so it cannot be reused.
    await db.rpc('delete_secret', { p_id: sel.user_token_secret_id });
    ok(await db.from('pending_asset_selections').delete().eq('id', sel.id));

    if (!connected.length) throw new HttpError(failed[0]?.error ?? 'Nothing was connected');

    return json({ connected, failed });
  }),
);
