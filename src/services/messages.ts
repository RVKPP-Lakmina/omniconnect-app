import { supabase } from '@/lib/supabase';
import type { Message } from '@/types';

export async function fetchMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, direction, body, author_name, sent_at, status')
    .eq('conversation_id', conversationId)
    .order('sent_at');

  if (error) throw error;

  return data as Message[];
}
