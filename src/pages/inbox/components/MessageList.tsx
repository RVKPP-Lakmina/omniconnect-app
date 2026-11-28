import { useEffect, useRef } from 'react';
import { ErrorCard, Skeleton } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import type { Conversation, Message } from '@/types';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
  conversation: Conversation;
  messages: Message[];
  isLoading: boolean;
  error: unknown;
}

export function MessageList({ conversation, messages, isLoading, error }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  return (
    <div
      className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-5"
      role="log"
      aria-live="polite"
      aria-label="Messages"
    >
      {conversation.kind === 'comment' && conversation.context && (
        <div className="mx-auto max-w-xl rounded-xl border border-line bg-surface p-3 text-xs text-muted">
          <b className="text-ink">On post:</b> {conversation.context}
        </div>
      )}

      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="ml-auto h-10 w-1/2" />
        </div>
      )}

      {Boolean(error) && <ErrorCard message={errorMessage(error)} />}

      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}

      <div ref={bottomRef} />
    </div>
  );
}
