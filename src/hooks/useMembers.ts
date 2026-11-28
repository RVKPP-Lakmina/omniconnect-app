import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { fetchMembers } from '@/services/members';
import { useSession } from './useSession';

export function useMembers() {
  const { workspaceId } = useSession();

  return useQuery({
    queryKey: queryKeys.members(workspaceId),
    enabled: Boolean(workspaceId),
    queryFn: () => fetchMembers(workspaceId!),
  });
}
