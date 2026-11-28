import { useMemo, useState } from 'react';
import type { Conversation, InboxFilters } from '@/types';

const DEFAULT_FILTERS: InboxFilters = { account: 'all', kind: 'all', status: 'open', mine: false };

/** Filter state for the inbox list, plus the conversations that pass the current filters. */
export function useInboxFilters(conversations: Conversation[], currentUserId: string | undefined) {
  const [filters, setFilters] = useState<InboxFilters>(DEFAULT_FILTERS);

  const filtered = useMemo(
    () =>
      conversations.filter(
        (conversation) =>
          (filters.account === 'all' || conversation.account_id === filters.account) &&
          (filters.kind === 'all' || conversation.kind === filters.kind) &&
          (filters.status === 'all' || conversation.status === filters.status) &&
          (!filters.mine || conversation.assigned_to === currentUserId),
      ),
    [conversations, filters, currentUserId],
  );

  return { filters, setFilters, filtered };
}
