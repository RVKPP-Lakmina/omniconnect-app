import { AlertCircle, FlaskConical, Link2Off, Loader2, RefreshCw } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { MODE_LABEL } from '@/constants/labels';
import type { Account } from '@/types';
import { AccountStatusBadge } from './AccountStatusBadge';

interface AccountRowProps {
  account: Account;
  canManage: boolean;
  canSync: boolean;
  syncing: boolean;
  onSync: () => void;
  onDisconnect: () => void;
}

/** One connected account inside a channel card. */
export function AccountRow({
  account,
  canManage,
  canSync,
  syncing,
  onSync,
  onDisconnect,
}: AccountRowProps) {
  const isConnected = account.status === 'connected';
  const isWhatsApp = account.platform === 'whatsapp';
  const isSandbox = account.mode === 'sandbox';

  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{account.display_name}</p>
          <p className="truncate font-mono text-[11px] text-muted" title="Provider ID">
            {isWhatsApp && account.handle ? `${account.handle} · ` : ''}
            {account.external_id}
          </p>
        </div>
        <AccountStatusBadge status={account.status} />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge tone={isSandbox ? 'warn' : 'neutral'}>
          {isSandbox && <FlaskConical className="h-3 w-3" />}
          {MODE_LABEL[account.mode]}
        </Badge>

        {isConnected && canSync && !isWhatsApp && (
          <Button size="sm" variant="ghost" onClick={onSync} disabled={syncing}>
            {syncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Sync
          </Button>
        )}

        {canManage && account.status !== 'disconnected' && (
          <Button size="sm" variant="ghost" className="ml-auto text-bad" onClick={onDisconnect}>
            <Link2Off className="h-3.5 w-3.5" />
            Disconnect
          </Button>
        )}
      </div>

      {!isConnected && canManage && !isWhatsApp && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-warn">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Authorization is no longer valid. Reconnect to resume syncing.
        </p>
      )}
    </div>
  );
}
