import { Link, useNavigate, useParams } from 'react-router-dom';
import { Inbox as InboxIcon } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import {
  useAccounts,
  useConversations,
  useMembers,
  useNow,
  usePermissions,
  useRealtimeInvalidation,
  useSession,
} from '@/hooks';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { ConversationList } from './components/ConversationList';
import { ThreadView } from './components/ThreadView';
import { useInboxFilters } from './hooks/useInboxFilters';

export function InboxPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const now = useNow();
  const { workspaceId, user } = useSession();
  const { canManageChannels } = usePermissions();

  const accounts = useAccounts();
  const members = useMembers();
  const conversations = useConversations();

  const allConversations = conversations.data ?? [];
  const { filters, setFilters, filtered } = useInboxFilters(allConversations, user?.id);

  useRealtimeInvalidation('inbox', workspaceId, [
    { table: 'conversations', invalidate: queryKeys.conversations(workspaceId) },
    { table: 'messages', invalidate: queryKeys.messagesRoot },
  ]);

  const accountList = accounts.data ?? [];
  const selected = allConversations.find((conversation) => conversation.id === conversationId);

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] md:h-dvh">
      <ConversationList
        conversations={filtered}
        accounts={accountList}
        filters={filters}
        onFiltersChange={setFilters}
        activeId={conversationId}
        now={now}
        isLoading={conversations.isLoading}
        error={conversations.error ? errorMessage(conversations.error) : ''}
        onRetry={() => void conversations.refetch()}
        hasNoAccounts={accounts.isSuccess && accountList.length === 0}
        canManageChannels={canManageChannels}
      />

      <section
        aria-label="Conversation"
        className={cn('min-w-0 flex-1 flex-col bg-bg', conversationId ? 'flex' : 'hidden lg:flex')}
      >
        {selected ? (
          <ThreadView
            key={selected.id}
            conversation={selected}
            account={accountList.find((account) => account.id === selected.account_id)}
            members={members.data ?? []}
            now={now}
            onBack={() => navigate('/inbox')}
          />
        ) : conversations.isSuccess && conversationId ? (
          <EmptyState
            title="Conversation not found"
            body="It may be assigned to someone else or no longer exist."
            action={
              <Link to="/inbox">
                <Button size="sm" variant="secondary">
                  Back to inbox
                </Button>
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={<InboxIcon className="h-6 w-6" />}
            title="Select a conversation"
            body="Pick a thread on the left to read and reply."
          />
        )}
      </section>
    </div>
  );
}
