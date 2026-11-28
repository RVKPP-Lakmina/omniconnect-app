import type { Platform } from './platform';

export type ConversationKind = 'dm' | 'comment';
export type ConversationStatus = 'open' | 'pending' | 'resolved';

export interface Conversation {
  id: string;
  workspace_id: string;
  account_id: string;
  platform: Platform;
  kind: ConversationKind;
  external_thread_id: string;
  customer_name: string;
  context: string | null;
  preview: string;
  last_inbound_at: string | null;
  last_message_at: string;
  unread_count: number;
  status: ConversationStatus;
  assigned_to: string | null;
  has_uncertain_send: boolean;
}

/** Client-side inbox filters. `'all'` disables a filter. */
export interface InboxFilters {
  account: string;
  kind: ConversationKind | 'all';
  status: ConversationStatus | 'all';
  mine: boolean;
}
