// Step 1 of Facebook / Instagram connect: create a single-use server-side `state` and return the Meta dialog URL.
import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { LIMITS } from '../_shared/limits.ts';
import { enforceRateLimit } from '../_shared/rate-limit.ts';
import { db, env, ok, callbackUrl } from '../_shared/db.ts';
import { graphVersion } from '../_shared/graph.ts';
import { randomToken, sha256Hex } from '../_shared/crypto.ts';

export const SCOPES = {
  facebook: [
    'pages_show_list',
    'pages_read_engagement',
    'pages_manage_posts',
    'pages_manage_messages',
    'pages_read_user_content',
  ],
  instagram: [
    'instagram_basic',
    'instagram_manage_comments',
    'instagram_manage_messages',
    'pages_show_list',
    'pages_read_engagement',
  ],
} as const;

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));
    const { user } = await requireMember(req, body.workspaceId, ['admin']);

    await enforceRateLimit('oauth-start', user.id, body.workspaceId, LIMITS.oauthStart);

    const platform = body.platform as 'facebook' | 'instagram';

    if (!(platform in SCOPES)) throw new HttpError('Unsupported platform');

    // 256-bit random state; only its SHA-256 is stored, so a DB leak cannot be replayed.
    const state = randomToken(32);

    ok(
      await db.from('oauth_states').insert({
        id: await sha256Hex(state),
        workspace_id: body.workspaceId,
        user_id: user.id,
        platform,
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      }),
    );

    const url = new URL(`https://www.facebook.com/${graphVersion()}/dialog/oauth`);
    // Classic Facebook Login takes `scope`. Newer "Facebook Login for Business" apps instead take a `config_id`
    // (a saved permission set); set META_LOGIN_CONFIG_ID_FACEBOOK / _INSTAGRAM to use that mode.
    const configId = Deno.env.get(
      platform === 'facebook' ? 'META_LOGIN_CONFIG_ID_FACEBOOK' : 'META_LOGIN_CONFIG_ID_INSTAGRAM',
    );
    const params: Record<string, string> = {
      client_id: env('META_APP_ID'),
      redirect_uri: callbackUrl(),
      response_type: 'code',
      state,
    };

    if (configId) params.config_id = configId;
    else {
      params.scope = SCOPES[platform].join(',');
      params.auth_type = 'rerequest'; /* re-ask declined permissions */
    }

    url.search = new URLSearchParams(params).toString();

    return json({ url: url.href, scopes: SCOPES[platform] });
  }),
);
