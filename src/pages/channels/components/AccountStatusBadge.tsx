import { CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui';
import type { AccountStatus } from '@/types';

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  if (status === 'connected') {
    return (
      <Badge tone="ok">
        <CheckCircle2 className="h-3 w-3" />
        Connected
      </Badge>
    );
  }

  if (status === 'needs_reauth') return <Badge tone="warn">Reconnect needed</Badge>;

  return <Badge>Disconnected</Badge>;
}
