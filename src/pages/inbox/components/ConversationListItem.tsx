import { Link } from 'react-router-dom';
import { ChannelIcon, InitialsAvatar } from '@/components/common';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { relativeTime } from '@/lib/time';
import type { Account, Conversation } from '@/types';

interface ConversationListItemProps {
  conversation: Conversation;
  account: Account | undefined;
  active: boolean;
  now: number;
}

export function ConversationListItem({
  conversation,
  account,
  active,
  now,
}: ConversationListItemProps) {
  const hasUnread = conversation.unread_count > 0;

  return (
    <li>
      <Link
        to={`/inbox/${conversation.id}`}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'flex gap-3 border-b border-line/60 px-3 py-3 transition-colors hover:bg-surface-2',
          active && 'bg-brand-soft',
        )}
      >
        <div className="relative">
          <InitialsAvatar name={conversation.customer_name} />
          <ChannelIcon
            platform={conversation.platform}
            size="sm"
            className="absolute -bottom-1 -right-1 ring-2 ring-surface"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className={cn('truncate text-sm', hasUnread ? 'font-semibold' : 'font-medium')}>
              {conversation.customer_name}
            </p>
            <span className="shrink-0 text-[11px] text-muted">
              {relativeTime(conversation.last_message_at, now)}
            </span>
          </div>

          <p className="truncate text-[13px] text-muted">{conversation.preview || '…'}</p>

          <div className="mt-1 flex items-center gap-1.5">
            <span className="truncate text-[11px] text-muted">{account?.display_name}</span>
            {conversation.kind === 'comment' && <Badge>Comment</Badge>}
            {conversation.has_uncertain_send && <Badge tone="bad">Check send</Badge>}
            {hasUnread && (
              <span
                className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold text-brand-ink"
                aria-label={`${conversation.unread_count} unread`}
              >
                {conversation.unread_count}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}
