export type MessageDirection = 'inbound' | 'outbound';
export type MessageStatus = 'received' | 'sending' | 'sent' | 'failed' | 'uncertain';

export interface Message {
  id: string;
  conversation_id: string;
  direction: MessageDirection;
  body: string;
  author_name: string | null;
  sent_at: string;
  status: MessageStatus;
}

/** Result of the `send-reply` Edge Function. */
export interface SendReplyResult {
  status: 'sent' | 'uncertain' | 'failed' | 'pending' | 'resolved';
  id?: string;
  error?: string;
  duplicate?: boolean;
}
