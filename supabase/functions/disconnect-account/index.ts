import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { db, ok } from '../_shared/db.ts';
import { disconnectAccount } from '../_shared/accounts.ts';

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));

    await requireMember(req, body.workspaceId, ['admin']);
    const acc = ok(
      await db
        .from('connected_accounts')
        .select('id')
        .eq('id', body.accountId)
        .eq('workspace_id', body.workspaceId)
        .maybeSingle(),
    );

    if (!acc) throw new HttpError('Account not found', 404);

    await disconnectAccount(acc.id); // deletes the Vault secret; conversations stay for history

    return json({ ok: true });
  }),
);
