import { Activity, CheckCircle2, CircleSlash, XCircle, type LucideIcon } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui';
import type { WebhookOutcome } from '@/types';

const OUTCOMES: Record<WebhookOutcome, { tone: BadgeTone; icon: LucideIcon; label: string }> = {
  processed: { tone: 'ok', icon: CheckCircle2, label: 'Processed' },
  ignored: { tone: 'neutral', icon: CircleSlash, label: 'Ignored' },
  error: { tone: 'bad', icon: XCircle, label: 'Error (Meta will retry)' },
  received: { tone: 'warn', icon: Activity, label: 'Received' },
};

export function OutcomeBadge({ outcome }: { outcome: WebhookOutcome }) {
  const { tone, icon: Icon, label } = OUTCOMES[outcome];

  return (
    <Badge tone={tone}>
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  );
}
