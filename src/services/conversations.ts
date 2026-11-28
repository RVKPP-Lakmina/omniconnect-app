import { supabase } from '@/lib/supabase';
import type { Conversation, ConversationStatus } from '@/types';

const INBOX_LIMIT = 200;

export async function fetchConversations(workspaceId: string): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('last_message_at', { ascending: false })
    .limit(INBOX_LIMIT);

  if (error) throw error;

  return data as Conversation[];
}

/** Fields the `update_conversation` RPC understands. Only provided fields change. */
export interface ConversationUpdate {
  status?: ConversationStatus;
  /** `null` unassigns; `undefined` leaves the assignee untouched. */
  assignedTo?: string | null;
  markRead?: boolean;
}

export async function updateConversation(conversationId: string, update: ConversationUpdate) {
  const { error } = await supabase.rpc('update_conversation', {
    p_conversation: conversationId,
    p_status: update.status ?? null,
    p_assigned_to: update.assignedTo ?? null,
    p_set_assignee: update.assignedTo !== undefined,
    p_mark_read: update.markRead ?? false,
  });

  if (error) throw error;
}

/** Admin records the real outcome of a send whose delivery could not be confirmed. */
export async function resolveUncertainSend(conversationId: string, delivered: boolean) {
  const { error } = await supabase.rpc('resolve_uncertain_send', {
    p_conversation: conversationId,
    p_delivered: delivered,
  });

  if (error) throw error;
}
