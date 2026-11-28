import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { db, ok } from '../_shared/db.ts';
import { syncAccount } from '../_shared/sync.ts';
import { ProviderError } from '../_shared/graph.ts';

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));

    await requireMember(req, body.workspaceId, ['admin', 'marketing']);
    const acc = ok(
      await db
        .from('connected_accounts')
        .select('id, platform, external_id, status')
        .eq('id', body.accountId)
        .eq('workspace_id', body.workspaceId)
        .maybeSingle(),
    );

    if (!acc) throw new HttpError('Account not found', 404);

    if (acc.status !== 'connected') throw new HttpError('Reconnect this channel first');

    try {
      return json(await syncAccount(acc));
    } catch (e) {
      if (e instanceof ProviderError && e.kind === 'auth')
        await db.from('connected_accounts').update({ status: 'needs_reauth' }).eq('id', acc.id);

      throw e;
    }
  }),
);
