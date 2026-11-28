// Returns the staged Pages / IG accounts (names + ids only, never tokens) for the confirmation screen.
// pending_asset_selections has no client grants, so the browser can only learn about it through this function.
import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { LIMITS } from '../_shared/limits.ts';
import { enforceRateLimit } from '../_shared/rate-limit.ts';
import { db, ok } from '../_shared/db.ts';

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));
    const { user } = await requireMember(req, body.workspaceId, ['admin']);

    await enforceRateLimit('get-selection', user.id, body.workspaceId, LIMITS.assetSelection);

    const sel = ok(
      await db
        .from('pending_asset_selections')
        .select(
          'id, workspace_id, user_id, platform, assets, granted_scopes, declined_scopes, expires_at',
        )
        .eq('id', body.selectionId)
        .maybeSingle(),
    );

    if (!sel || sel.workspace_id !== body.workspaceId || sel.user_id !== user.id)
      throw new HttpError('Selection not found. Start again.', 404);

    if (new Date(sel.expires_at) < new Date())
      throw new HttpError('Selection expired. Start again.');

    return json({
      platform: sel.platform,
      grantedScopes: sel.granted_scopes,
      declinedScopes: sel.declined_scopes,
      assets: (sel.assets as Record<string, unknown>[]).map((a) => ({
        id: a.id,
        name: a.name,
        pageName: a.pageName,
        category: a.category,
        picture: a.picture,
      })),
    });
  }),
);
