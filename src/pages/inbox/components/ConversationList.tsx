import { Link } from 'react-router-dom';
import { PlugZap } from 'lucide-react';
import { Button, EmptyState, ErrorCard, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Account, Conversation, InboxFilters } from '@/types';
import { ConversationListItem } from './ConversationListItem';
import { InboxFilterBar } from './InboxFilterBar';

interface ConversationListProps {
  conversations: Conversation[];
  accounts: Account[];
  filters: InboxFilters;
  onFiltersChange: (filters: InboxFilters) => void;
  activeId: string | undefined;
  now: number;
  isLoading: boolean;
  error: string;
  onRetry: () => void;
  /** True when the workspace has no connected channels at all. */
  hasNoAccounts: boolean;
  canManageChannels: boolean;
}

/** Left pane: filters + the list of conversations. On mobile it hides while a thread is open. */
export function ConversationList({
  conversations,
  accounts,
  filters,
  onFiltersChange,
  activeId,
  now,
  isLoading,
  error,
  onRetry,
  hasNoAccounts,
  canManageChannels,
}: ConversationListProps) {
  const accountById = new Map(accounts.map((account) => [account.id, account]));

  return (
    <section
      aria-label="Conversations"
      className={cn(
        'w-full shrink-0 flex-col border-r border-line bg-surface lg:flex lg:w-[340px]',
        activeId ? 'hidden' : 'flex',
      )}
    >
      <div className="space-y-2 border-b border-line p-3">
        <h1 className="px-1 text-base font-semibold">Inbox</h1>
        <InboxFilterBar filters={filters} accounts={accounts} onChange={onFiltersChange} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading && (
          <div className="space-y-3 p-3">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-3">
            <ErrorCard
              message={error}
              action={
                <Button size="sm" variant="secondary" onClick={onRetry}>
                  Retry
                </Button>
              }
            />
          </div>
        )}

        {!isLoading && !error && hasNoAccounts && (
          <EmptyState
            icon={<PlugZap className="h-6 w-6" />}
            title="Connect a channel to see conversations"
            body="Link a Facebook Page, Instagram account or WhatsApp number and messages will appear here."
            action={
              canManageChannels ? (
                <Link to="/channels">
                  <Button size="sm">Connect a channel</Button>
                </Link>
              ) : (
                <p className="text-xs text-muted">Ask a workspace admin to connect one.</p>
              )
            }
          />
        )}

        {!isLoading && !error && !hasNoAccounts && conversations.length === 0 && (
          <EmptyState
            title="Nothing here"
            body="No conversations match these filters yet. New messages arrive in real time."
          />
        )}

        <ul>
          {conversations.map((conversation) => (
            <ConversationListItem
              key={conversation.id}
              conversation={conversation}
              account={accountById.get(conversation.account_id)}
              active={conversation.id === activeId}
              now={now}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
