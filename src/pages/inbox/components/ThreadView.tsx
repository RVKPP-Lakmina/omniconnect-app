import { useMessages, usePermissions } from '@/hooks';
import type { Account, Conversation, Member } from '@/types';
import { useReplyComposer } from '../hooks/useReplyComposer';
import { useThreadActions } from '../hooks/useThreadActions';
import { getReplyBlockedReason } from '../utils/replyBlockedReason';
import { ConfirmSendDialog } from './ConfirmSendDialog';
import { MessageList } from './MessageList';
import { ReplyComposer } from './ReplyComposer';
import { ThreadHeader } from './ThreadHeader';
import { UncertainSendBanner } from './UncertainSendBanner';

interface ThreadViewProps {
  conversation: Conversation;
  account: Account | undefined;
  members: Member[];
  now: number;
  onBack: () => void;
}

/** One open conversation: header, messages, reply composer and the send-confirmation dialog. */
export function ThreadView({ conversation, account, members, now, onBack }: ThreadViewProps) {
  const { canReply, canAssign, canResolveUncertainSend } = usePermissions();
  const messages = useMessages(conversation.id);
  const composer = useReplyComposer(conversation);
  const actions = useThreadActions(conversation);

  const blockedReason = getReplyBlockedReason({ canReply, account, conversation, now });

  return (
    <>
      <ThreadHeader
        conversation={conversation}
        account={account}
        members={members}
        now={now}
        canReply={canReply}
        canAssign={canAssign}
        onUpdate={actions.update}
        onBack={onBack}
      />

      {conversation.has_uncertain_send && (
        <UncertainSendBanner
          canResolve={canResolveUncertainSend}
          onResolve={actions.resolveUncertain}
        />
      )}

      <MessageList
        conversation={conversation}
        messages={messages.data ?? []}
        isLoading={messages.isLoading}
        error={messages.error}
      />

      <ReplyComposer
        customerName={conversation.customer_name}
        text={composer.text}
        onTextChange={composer.setText}
        onSubmit={composer.requestConfirmation}
        blockedReason={blockedReason}
      />

      <ConfirmSendDialog
        open={composer.confirmOpen}
        onOpenChange={composer.setConfirmOpen}
        recipient={conversation.customer_name}
        channel={account?.display_name ?? conversation.platform}
        text={composer.pendingText}
        sending={composer.sending}
        networkIssue={composer.networkIssue}
        onConfirm={composer.send}
      />
    </>
  );
}
