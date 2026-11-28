import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { fetchConversations } from '@/services/conversations';
import { useSession } from './useSession';

export function useConversations() {
  const { workspaceId } = useSession();

  return useQuery({
    queryKey: queryKeys.conversations(workspaceId),
    enabled: Boolean(workspaceId),
    queryFn: () => fetchConversations(workspaceId!),
  });
}
