// Meta "Data Deletion Request Callback URL".
//  POST (form-encoded signed_request) -> verify HMAC, delete that Facebook user's connected channels + tokens,
//        respond { url, confirmation_code } as Meta requires.
//  GET  ?code=...                      -> human-readable status page (the `url` we hand back).
import { db, env, ok } from '../_shared/db.ts';
import { parseSignedRequest, randomToken } from '../_shared/crypto.ts';
import { disconnectAccount } from '../_shared/accounts.ts';

const html = (body: string, status = 200) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><title>OmniConnect data deletion</title><body style="font:16px system-ui;max-width:36rem;margin:4rem auto;padding:0 1rem">${body}</body>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const code = url.searchParams.get('code') ?? '';
    const row = code
      ? ok(await db.from('data_deletion_requests').select('*').eq('code', code).maybeSingle())
      : null;

    return row
      ? html(
          `<h1>Deletion request ${esc(row.code)}</h1><p>Status: <b>${esc(row.status)}</b>. ${row.accounts_removed} connected channel(s) and their access tokens were permanently removed on ${esc(new Date(row.requested_at).toUTCString())}.</p>`,
        )
      : html('<h1>Request not found</h1>', 404);
  }

  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const form = await req.formData().catch(() => null);
  const signed = String(form?.get('signed_request') ?? '');
  const payload = await parseSignedRequest(signed, env('META_APP_SECRET'));
  const metaUserId = payload?.user_id ? String(payload.user_id) : '';

  if (!metaUserId) return new Response('Invalid signed_request', { status: 400 });

  const accounts =
    ok(await db.from('connected_accounts').select('id').eq('meta_user_id', metaUserId)) ?? [];

  for (const a of accounts) await disconnectAccount(a.id, true); // Vault secret + credentials + account row

  const code = randomToken(8);

  ok(
    await db
      .from('data_deletion_requests')
      .insert({ code, meta_user_id: metaUserId, accounts_removed: accounts.length }),
  );

  const base = `${env('SUPABASE_URL')}/functions/v1/data-deletion`;

  return Response.json({ url: `${base}?code=${code}`, confirmation_code: code });
});
