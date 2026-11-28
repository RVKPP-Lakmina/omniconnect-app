import { invoke } from '@/lib/api';
import type { SendReplyResult } from '@/types';

interface SendReplyInput {
  workspaceId: string;
  conversationId: string;
  /** Idempotency key. Reusing it can never cause a second delivery. */
  operationId: string;
  text: string;
}

export function sendReply(input: SendReplyInput) {
  return invoke<SendReplyResult>('send-reply', { ...input });
}
