import { cn } from '@/lib/cn';
import { formatTimestamp } from '@/lib/time';
import type { Message } from '@/types';

export function MessageBubble({ message }: { message: Message }) {
  const outbound = message.direction === 'outbound';
  const showStatus = message.status !== 'received' && message.status !== 'sent';

  return (
    <div className={cn('flex', outbound ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm',
          outbound
            ? 'rounded-br-md bg-brand text-brand-ink'
            : 'rounded-bl-md border border-line bg-surface',
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>

        <p className={cn('mt-1 text-[10.5px]', outbound ? 'text-brand-ink/70' : 'text-muted')}>
          {outbound && message.author_name ? `${message.author_name} · ` : ''}
          {formatTimestamp(message.sent_at)}
          {showStatus ? ` · ${message.status}` : ''}
        </p>
      </div>
    </div>
  );
}
