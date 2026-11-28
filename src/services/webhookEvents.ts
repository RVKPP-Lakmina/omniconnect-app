import { supabase } from '@/lib/supabase';
import type { WebhookEvent } from '@/types';

export async function fetchWebhookEvents(workspaceId: string): Promise<WebhookEvent[]> {
  const { data, error } = await supabase
    .from('webhook_events')
    .select('id, object, outcome, error, signature_valid, received_at')
    .eq('workspace_id', workspaceId)
    .order('received_at', { ascending: false })
    .limit(100);

  if (error) throw error;

  return data as WebhookEvent[];
}
