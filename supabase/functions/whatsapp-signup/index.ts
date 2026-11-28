// WhatsApp Embedded Signup handler. The browser runs FB.login({config_id, response_type:'code'}) and posts the
// authorization `code` plus the WABA / phone ids reported by the signup session. Those ids are UNTRUSTED hints:
// we only accept them if the token obtained from the code can actually read them on the Graph API.
import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { LIMITS } from '../_shared/limits.ts';
import { enforceRateLimit } from '../_shared/rate-limit.ts';
import { env } from '../_shared/db.ts';
import { graph, graphPublic } from '../_shared/graph.ts';
import { connectAccount } from '../_shared/accounts.ts';

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));
    const { user } = await requireMember(req, body.workspaceId, ['admin']);

    await enforceRateLimit('whatsapp-signup', user.id, body.workspaceId, LIMITS.whatsappConnect);

    const code = String(body.code ?? '');

    if (!code) throw new HttpError('Authorization code missing. Finish the Meta signup dialog.');

    // JS-SDK flow: the code is exchanged WITHOUT a redirect_uri.
    const token = await graphPublic<{ access_token: string }>('oauth/access_token', {
      client_id: env('META_APP_ID'),
      client_secret: env('META_APP_SECRET'),
      code,
    });

    let wabaId = String(body.wabaId ?? ''),
      phoneId = String(body.phoneNumberId ?? '');
    const appToken = `${env('META_APP_ID')}|${env('META_APP_SECRET')}`;
    const dbg = await graph<{
      data: { user_id?: string; granular_scopes?: { scope: string; target_ids?: string[] }[] };
    }>('debug_token', appToken, { query: { input_token: token.access_token } }).catch(() => null);

    if (!wabaId) {
      // Fallback when the client did not capture the session event: discover from the token's granular scopes.
      wabaId =
        dbg?.data.granular_scopes?.find((s) => s.scope === 'whatsapp_business_management')
          ?.target_ids?.[0] ?? '';
    }

    if (!wabaId) throw new HttpError('No WhatsApp Business Account was authorized.');

    // Validate against Graph with the user's own token (proves they hold access to this WABA).
    const waba = await graph<{ id: string; name: string }>(wabaId, token.access_token, {
      query: { fields: 'id,name' },
    });
    const phones = await graph<{
      data: { id: string; display_phone_number: string; verified_name: string }[];
    }>(`${waba.id}/phone_numbers`, token.access_token, {
      query: { fields: 'id,display_phone_number,verified_name' },
    });
    const phone = phoneId ? phones.data.find((p) => p.id === phoneId) : phones.data[0];

    if (!phone)
      throw new HttpError(
        'That phone number does not belong to the authorized WhatsApp Business Account.',
      );

    phoneId = phone.id;

    // Receive inbound messages for this WABA.
    await graph(`${waba.id}/subscribed_apps`, token.access_token, { method: 'POST' });

    const accountId = await connectAccount({
      workspaceId: body.workspaceId,
      userId: user.id,
      platform: 'whatsapp',
      externalId: phone.id,
      displayName: phone.verified_name || waba.name,
      handle: phone.display_phone_number,
      mode: 'embedded_signup',
      token: token.access_token,
      scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'],
      wabaId: waba.id,
      metaUserId: dbg?.data.user_id ?? null,
    });

    return json({
      accountId,
      phone: phone.display_phone_number,
      name: phone.verified_name,
      wabaId: waba.id,
    });
  }),
);
