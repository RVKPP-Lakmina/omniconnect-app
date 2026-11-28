// Outbound reply with the safety rails the brief requires:
//  1. role + assignment check            4. server-side lock (one active send per conversation)
//  2. 24-hour window enforced BEFORE Meta 5. ambiguous outcome (timeout / 5xx) => 'uncertain', never auto-resent
//  3. idempotency key (operation_id)     6. repeating an operation_id returns the stored result, never calls Meta
import { handler, json, HttpError } from '../_shared/http.ts';
import { requireMember } from '../_shared/auth.ts';
import { LIMITS } from '../_shared/limits.ts';
import { enforceRateLimit } from '../_shared/rate-limit.ts';
import { db, ok, one, loadToken } from '../_shared/db.ts';
import { ProviderError } from '../_shared/graph.ts';
import { sendTextViaMeta } from '../_shared/outbound.ts';
import { replyWindowOpen } from '../_shared/window.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LENGTH = { facebook: 2000, instagram: 1000, whatsapp: 4096 } as const;

const WINDOW_CLOSED_MESSAGE =
  'The 24-hour reply window has closed. Free-form replies are not allowed by Meta; use an approved template (WhatsApp) or wait for the customer to message again.';
const BLOCKED_MESSAGE =
  'Another reply on this conversation is still pending or needs review. Check it before sending again.';
const UNCERTAIN_MESSAGE =
  'We could not confirm delivery. Check the conversation on the platform before sending again; sending is paused for this conversation.';

interface SendClaim {
  created: boolean;
  blocked: boolean;
  operation: { status: string } | null;
}

Deno.serve(
  handler(async (req) => {
    const body = await req.json().catch(() => ({}));
    const { user, member } = await requireMember(req, body.workspaceId, [
      'admin',
      'marketing',
      'agent',
    ]);

    await enforceRateLimit('send-reply', user.id, body.workspaceId, LIMITS.sendReply);

    // 1. Validate the request.
    const operationId = String(body.operationId ?? '');

    if (!UUID.test(operationId)) throw new HttpError('Invalid operation id');

    const text = String(body.text ?? '').trim();

    if (!text) throw new HttpError('Write a reply first');

    // 2. Load what we are replying to and check the caller may reply to it.
    const conversation = ok(
      await db
        .from('conversations')
        .select('*')
        .eq('id', body.conversationId)
        .eq('workspace_id', body.workspaceId)
        .maybeSingle(),
    );

    if (!conversation) throw new HttpError('Conversation not found', 404);

    const assignedToSomeoneElse = conversation.assigned_to && conversation.assigned_to !== user.id;

    if (member.role === 'agent' && assignedToSomeoneElse) {
      throw new HttpError('This conversation is assigned to someone else', 403);
    }

    const maxLength = MAX_LENGTH[conversation.platform as keyof typeof MAX_LENGTH];

    if (text.length > maxLength) {
      throw new HttpError(
        `Reply is too long for ${conversation.platform} (max ${maxLength} characters)`,
      );
    }

    const account = one(
      await db.from('connected_accounts').select('*').eq('id', conversation.account_id).single(),
    );

    if (account.status !== 'connected') {
      throw new HttpError('Reconnect this channel before replying');
    }

    // 3. A retry of an operation we already know about: report it, do NOT touch Meta.
    const known = ok(
      await db
        .from('send_operations')
        .select('status, external_message_id, error')
        .eq('operation_id', operationId)
        .maybeSingle(),
    );

    if (known) {
      const statusCode = known.status === 'failed' ? 409 : 200;

      return json({ status: known.status, duplicate: true, error: known.error }, statusCode);
    }

    // 4. The 24-hour customer-service window applies to direct messages on every channel.
    if (conversation.kind === 'dm' && !replyWindowOpen(conversation.last_inbound_at)) {
      throw new HttpError(WINDOW_CLOSED_MESSAGE, 422);
    }

    // 5. Take the server-side lock for this conversation.
    const claimResult = await db.rpc('claim_send', {
      p_operation: operationId,
      p_conversation: conversation.id,
      p_user: user.id,
      p_body: text,
    });

    if (claimResult.error) throw new Error(claimResult.error.message);

    const claim = claimResult.data as SendClaim;

    if (claim.blocked) throw new HttpError(BLOCKED_MESSAGE, 409);

    if (!claim.created) return json({ status: claim.operation?.status, duplicate: true });

    // 6. Call Meta. After this point a failure may mean Meta already accepted the message.
    let dispatched = false;

    try {
      const credentials = one(
        await db
          .from('channel_credentials')
          .select('token_secret_id, page_id')
          .eq('account_id', account.id)
          .single(),
      );
      const token = await loadToken(credentials.token_secret_id);

      dispatched = true;

      const externalId = await sendTextViaMeta(
        {
          platform: conversation.platform,
          kind: conversation.kind,
          externalThreadId: conversation.external_thread_id,
          customerExternalId: conversation.customer_external_id,
          accountExternalId: account.external_id,
          pageId: credentials.page_id,
        },
        token,
        text,
      );

      ok(
        await db.rpc('ingest_message', {
          p_account: account.id,
          p_kind: conversation.kind,
          p_thread: conversation.external_thread_id,
          p_customer_id: conversation.customer_external_id,
          p_customer_name: null,
          p_context: conversation.context,
          p_external_message_id: externalId,
          p_direction: 'outbound',
          p_body: text,
          p_author: member.display_name,
          p_sent_at: new Date().toISOString(),
          p_status: 'sent',
        }),
      );

      await db.rpc('finish_send', {
        p_operation: operationId,
        p_status: 'sent',
        p_external_id: externalId,
        p_error: null,
      });

      return json({ status: 'sent', id: externalId });
    } catch (error) {
      const ambiguous = dispatched && (!(error instanceof ProviderError) || error.ambiguous);
      const message = error instanceof Error ? error.message : 'Send failed';

      // Expired or revoked token (Graph code 190): flag the channel so an admin is asked to reconnect.
      if (error instanceof ProviderError && error.kind === 'auth') {
        await db.from('connected_accounts').update({ status: 'needs_reauth' }).eq('id', account.id);
      }

      await db.rpc('finish_send', {
        p_operation: operationId,
        p_status: ambiguous ? 'uncertain' : 'failed',
        p_external_id: null,
        p_error: message,
      });

      if (ambiguous) return json({ status: 'uncertain', error: UNCERTAIN_MESSAGE }, 202);

      throw new HttpError(message, 400);
    }
  }),
);
