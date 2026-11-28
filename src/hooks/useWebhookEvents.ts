import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { fetchWebhookEvents } from '@/services/webhookEvents';
import { useSession } from './useSession';
import { usePermissions } from './usePermissions';

/** Webhook delivery log. Admin-only: RLS returns nothing for other roles, so we do not even ask. */
export function useWebhookEvents() {
  const { workspaceId } = useSession();
  const { canViewActivity } = usePermissions();

  return useQuery({
    queryKey: queryKeys.webhookEvents(workspaceId),
    enabled: Boolean(workspaceId) && canViewActivity,
    queryFn: () => fetchWebhookEvents(workspaceId!),
  });
}
