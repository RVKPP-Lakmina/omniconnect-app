import { ArrowLeft } from 'lucide-react';
import { ChannelIcon } from '@/components/common';
import { Badge, Select } from '@/components/ui';
import type { ConversationUpdate } from '@/services/conversations';
import type { Account, Conversation, ConversationStatus, Member } from '@/types';
import { WindowChip } from './WindowChip';

interface ThreadHeaderProps {
  conversation: Conversation;
  account: Account | undefined;
  members: Member[];
  now: number;
  canReply: boolean;
  canAssign: boolean;
  onUpdate: (change: ConversationUpdate) => void;
  onBack: () => void;
}

export function ThreadHeader({
  conversation,
  account,
  members,
  now,
  canReply,
  canAssign,
  onUpdate,
  onBack,
}: ThreadHeaderProps) {
  const assignee = members.find((member) => member.user_id === conversation.assigned_to);
  const assignableMembers = members.filter((member) => member.role !== 'analyst');

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-3">
      <button
        className="rounded-md p-1.5 hover:bg-surface-2 lg:hidden"
        onClick={onBack}
        aria-label="Back to conversations"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>

      <ChannelIcon platform={conversation.platform} />

      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold">{conversation.customer_name}</h2>
        <p className="truncate text-xs text-muted">
          {account?.display_name} ·{' '}
          {conversation.kind === 'dm' ? 'Direct message' : 'Comment thread'}
        </p>
      </div>

      <WindowChip conversation={conversation} now={now} />

      <Select
        aria-label="Status"
        value={conversation.status}
        disabled={!canReply}
        onChange={(e) => onUpdate({ status: e.target.value as ConversationStatus })}
      >
        <option value="open">Open</option>
        <option value="pending">Pending</option>
        <option value="resolved">Resolved</option>
      </Select>

      {canAssign ? (
        <Select
          aria-label="Assignee"
          value={conversation.assigned_to ?? ''}
          onChange={(e) => onUpdate({ assignedTo: e.target.value || null })}
        >
          <option value="">Unassigned</option>
          {assignableMembers.map((member) => (
            <option key={member.user_id} value={member.user_id}>
              {member.display_name}
            </option>
          ))}
        </Select>
      ) : (
        conversation.assigned_to && (
          <Badge>Assigned to {assignee?.display_name ?? 'teammate'}</Badge>
        )
      )}
    </header>
  );
}
