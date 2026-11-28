// Step 2: Meta redirects the browser here. Validate state (single use), exchange code -> short -> long-lived
// token, discover assets, stash the token in Vault, and send the user to the confirmation screen.
import { db, env, ok, one, callbackUrl, saveToken } from '../_shared/db.ts';
import { graph, graphPublic } from '../_shared/graph.ts';
import { sha256Hex } from '../_shared/crypto.ts';

const back = (query: Record<string, string>) => {
  const base = env('APP_URL').replace(/#.*$/, '').replace(/\/$/, '');

  return Response.redirect(`${base}/channels?${new URLSearchParams(query)}`, 303);
};
const sel = (id: string) =>
  Response.redirect(
    `${env('APP_URL').replace(/#.*$/, '').replace(/\/$/, '')}/channels/select?selection=${id}`,
    303,
  );

const REQUIRED = {
  facebook: ['pages_show_list', 'pages_manage_messages'],
  instagram: ['pages_show_list', 'instagram_basic'],
} as const;

Deno.serve(async (req) => {
  const url = new URL(req.url);

  try {
    const metaError = url.searchParams.get('error');

    if (metaError)
      return back({
        error: url.searchParams.get('error_description') ?? 'Authorization was cancelled.',
      });

    const state = url.searchParams.get('state'),
      code = url.searchParams.get('code');

    if (!state || !code) return back({ error: 'Authorization was incomplete. Start again.' });

    // Atomic consume: DELETE ... RETURNING. A replayed or expired state yields nothing.
    const pending = ok(await db.rpc('consume_oauth_state', { p_hash: await sha256Hex(state) }));

    if (!pending?.id)
      return back({ error: 'This authorization link expired or was already used. Start again.' });

    const platform = pending.platform as 'facebook' | 'instagram';

    // Defence in depth: the user who started the flow must still be an admin of that workspace.
    const m = ok(
      await db
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', pending.workspace_id)
        .eq('user_id', pending.user_id)
        .maybeSingle(),
    );

    if (m?.role !== 'admin') return back({ error: 'Administrator access required.' });

    // code -> short-lived user token
    const short = await graphPublic<{ access_token: string }>('oauth/access_token', {
      client_id: env('META_APP_ID'),
      client_secret: env('META_APP_SECRET'),
      redirect_uri: callbackUrl(),
      code,
    });
    // short -> long-lived (~60 days) user token
    const long = await graphPublic<{ access_token: string; expires_in?: number }>(
      'oauth/access_token',
      {
        grant_type: 'fb_exchange_token',
        client_id: env('META_APP_ID'),
        client_secret: env('META_APP_SECRET'),
        fb_exchange_token: short.access_token,
      },
    );
    const userToken = long.access_token;

    // Which permissions were actually granted?
    const perms = await graph<{ data: { permission: string; status: string }[] }>(
      'me/permissions',
      userToken,
    );
    const granted = perms.data.filter((p) => p.status === 'granted').map((p) => p.permission);
    const declined = perms.data.filter((p) => p.status !== 'granted').map((p) => p.permission);
    const missing = REQUIRED[platform].filter((s) => !granted.includes(s));

    if (missing.length)
      return back({
        error: `Missing required permissions: ${missing.join(', ')}. Click Connect again and approve them.`,
      });

    const me = await graph<{ id: string }>('me', userToken, { query: { fields: 'id' } });
    const pages = await graph<{ data: Record<string, any>[] }>('me/accounts', userToken, {
      query: {
        fields:
          'id,name,category,picture{url},instagram_business_account{id,username,profile_picture_url}',
        limit: '100',
      },
    });
    const assets = pages.data
      .filter((p) => platform === 'facebook' || p.instagram_business_account)
      .map((p) => ({
        id: platform === 'instagram' ? p.instagram_business_account.id : p.id,
        pageId: p.id,
        pageName: p.name,
        category: p.category ?? null,
        name: platform === 'instagram' ? p.instagram_business_account.username : p.name,
        picture:
          platform === 'instagram'
            ? p.instagram_business_account.profile_picture_url
            : (p.picture?.data?.url ?? null),
        ig: p.instagram_business_account ?? null,
      }));

    if (!assets.length) {
      return back({
        error:
          platform === 'instagram'
            ? 'No Instagram Professional account is linked to your Pages. Link one to a Page and try again.'
            : 'No Facebook Pages were returned. Make sure you selected Pages in the Meta dialog.',
      });
    }

    // Long-lived user token goes to Vault (server only); the browser only ever sees names + ids.
    const secretId = await saveToken(userToken, `${platform}:user:${me.id}`);
    const row = one(
      await db
        .from('pending_asset_selections')
        .insert({
          workspace_id: pending.workspace_id,
          user_id: pending.user_id,
          platform,
          user_token_secret_id: secretId,
          granted_scopes: granted,
          declined_scopes: declined,
          assets: assets.map((a) => ({ ...a, metaUserId: me.id })),
          expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
        })
        .select('id')
        .single(),
    );

    return sel(row.id);
  } catch (e) {
    console.error('oauth-callback:', e instanceof Error ? e.message : e);

    return back({ error: e instanceof Error ? e.message : 'Connection failed. Try again.' });
  }
});
