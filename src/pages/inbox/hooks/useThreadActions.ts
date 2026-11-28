import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { usePermissions, useSession } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import {
  resolveUncertainSend,
  updateConversation,
  type ConversationUpdate,
} from '@/services/conversations';
import type { Conversation } from '@/types';

/** Status / assignment changes, uncertain-send resolution, and auto mark-as-read for one thread. */
export function useThreadActions(conversation: Conversation) {
  const { workspaceId } = useSession();
  const { canReply } = usePermissions();
  const queryClient = useQueryClient();

  const refreshConversations = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.conversations(workspaceId) });

  // Opening a thread marks it read (only for roles that can act on it).
  const { id, unread_count: unreadCount } = conversation;

  useEffect(() => {
    if (unreadCount === 0 || !canReply) return;

    void updateConversation(id, { markRead: true }).then(refreshConversations);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, unreadCount, canReply]);

  async function update(change: ConversationUpdate) {
    try {
      await updateConversation(conversation.id, change);
      await refreshConversations();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function resolveUncertain(delivered: boolean) {
    try {
      await resolveUncertainSend(conversation.id, delivered);
      toast.success('Send reviewed. Replying is enabled again.');
      await refreshConversations();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return { update, resolveUncertain };
}
