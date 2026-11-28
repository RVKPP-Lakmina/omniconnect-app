import { replyWindowOpen } from '@/lib/replyWindow';
import type { Account, Conversation } from '@/types';

interface ReplyGuardInput {
  canReply: boolean;
  account: Account | undefined;
  conversation: Conversation;
  now: number;
}

/**
 * Why the composer is locked, or an empty string when replying is allowed.
 * The server enforces the same rules; this only explains them to the user up front.
 */
export function getReplyBlockedReason({
  canReply,
  account,
  conversation,
  now,
}: ReplyGuardInput): string {
  if (!canReply) return 'Your role is read-only in this workspace.';

  if (account?.status !== 'connected') {
    return 'This channel is disconnected. Reconnect it from Channels to reply.';
  }

  if (conversation.has_uncertain_send) {
    return 'A previous reply could not be confirmed. Sending is paused until it is reviewed.';
  }

  const windowApplies = conversation.kind === 'dm';

  if (windowApplies && !replyWindowOpen(conversation.last_inbound_at, now)) {
    return "The 24-hour reply window has closed. Meta only allows free-form replies within 24 hours of the customer's last message.";
  }

  return '';
}
