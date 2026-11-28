// SANDBOX FALLBACK (clearly labelled in the UI): full Embedded Signup needs Meta Business / Tech Provider
// verification. For testing, an admin supplies the Meta *test number's* WABA + phone_number_id. The access
// token is NEVER typed into the UI: it lives in the server-side secret META_WA_SYSTEM_TOKEN (a system-user or
// temporary test token). Both ids are validated against Graph before anything is saved.
import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { LIMITS } from '../_shared/limits.ts';
import { enforceRateLimit } from '../_shared/rate-limit.ts';
import { graph } from '../_shared/graph.ts';
import { connectAccount } from '../_shared/accounts.ts';

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));
    const { user } = await requireMember(req, body.workspaceId, ['admin']);

    await enforceRateLimit('whatsapp-sandbox', user.id, body.workspaceId, LIMITS.whatsappConnect);

    const wabaId = String(body.wabaId ?? '').trim(),
      phoneId = String(body.phoneNumberId ?? '').trim();

    if (!/^\d{6,20}$/.test(wabaId) || !/^\d{6,20}$/.test(phoneId))
      throw new HttpError('Enter the numeric WABA ID and Phone Number ID from Meta API Setup.');

    const token = Deno.env.get('META_WA_SYSTEM_TOKEN');

    if (!token)
      throw new HttpError('Sandbox is not configured on the server (META_WA_SYSTEM_TOKEN).', 503);

    const phones = await graph<{
      data: { id: string; display_phone_number: string; verified_name: string }[];
    }>(`${wabaId}/phone_numbers`, token, {
      query: { fields: 'id,display_phone_number,verified_name' },
    });
    const phone = phones.data.find((p) => p.id === phoneId);

    if (!phone)
      throw new HttpError(
        'This Phone Number ID does not belong to that WABA, or the server token cannot access it.',
      );

    await graph(`${wabaId}/subscribed_apps`, token, { method: 'POST' });
    const accountId = await connectAccount({
      workspaceId: body.workspaceId,
      userId: user.id,
      platform: 'whatsapp',
      externalId: phone.id,
      displayName: `${phone.verified_name || 'Test number'} (Sandbox)`,
      handle: phone.display_phone_number,
      mode: 'sandbox',
      token,
      scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'],
      wabaId,
    });

    return json({ accountId, phone: phone.display_phone_number });
  }),
);
