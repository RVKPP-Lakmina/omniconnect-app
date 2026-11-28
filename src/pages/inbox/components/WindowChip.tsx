import { Clock, Lock, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui';
import { replyWindowOpen, windowRemainingMs } from '@/lib/replyWindow';
import { formatRemaining } from '@/lib/time';
import type { Conversation } from '@/types';

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** 24-hour reply window indicator: green above 6h, amber below, red once closed. */
export function WindowChip({ conversation, now }: { conversation: Conversation; now: number }) {
  if (conversation.kind === 'comment') {
    return (
      <Badge>
        <MessageSquare className="h-3 w-3" />
        Comment thread
      </Badge>
    );
  }

  if (!replyWindowOpen(conversation.last_inbound_at, now)) {
    return (
      <Badge tone="bad">
        <Lock className="h-3 w-3" />
        Window closed
      </Badge>
    );
  }

  const remaining = windowRemainingMs(conversation.last_inbound_at, now);

  return (
    <Badge tone={remaining < SIX_HOURS ? 'warn' : 'ok'}>
      <Clock className="h-3 w-3" />
      {formatRemaining(remaining)} left
    </Badge>
  );
}
