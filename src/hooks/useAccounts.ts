import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { fetchAccounts } from '@/services/accounts';
import { useSession } from './useSession';

export function useAccounts() {
  const { workspaceId } = useSession();

  return useQuery({
    queryKey: queryKeys.accounts(workspaceId),
    enabled: Boolean(workspaceId),
    queryFn: () => fetchAccounts(workspaceId!),
  });
}
