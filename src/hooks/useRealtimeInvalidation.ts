import { useEffect } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

interface Subscription {
  table: string;
  /** Query key to refetch whenever a row in this table changes. */
  invalidate: QueryKey;
}

/**
 * Subscribe to Postgres changes for a workspace and refetch the matching queries.
 * Realtime respects RLS, so a user only receives rows they could SELECT anyway.
 */
export function useRealtimeInvalidation(
  channelName: string,
  workspaceId: string | null,
  subscriptions: Subscription[],
  enabled = true,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!workspaceId || !enabled) return;

    let channel = supabase.channel(`${channelName}-${workspaceId}`);

    for (const { table, invalidate } of subscriptions) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: invalidate }),
      );
    }

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
    // `subscriptions` is a fresh array each render; the channel only depends on its identity inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName, workspaceId, enabled, queryClient]);
}
