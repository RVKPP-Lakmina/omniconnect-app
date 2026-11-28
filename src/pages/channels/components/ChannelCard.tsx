import type { ReactNode } from 'react';
import { ChannelIcon } from '@/components/common';
import { Card, Skeleton } from '@/components/ui';
import { PLATFORM_BLURB, PLATFORM_LABEL } from '@/constants/labels';
import type { Account, Platform } from '@/types';
import { AccountRow } from './AccountRow';
import { ScopeChips } from './ScopeChips';

interface ChannelCardProps {
  platform: Platform;
  accounts: Account[];
  loading: boolean;
  canManage: boolean;
  canSync: boolean;
  syncingAccountId: string | null;
  onSync: (accountId: string) => void;
  onDisconnect: (account: Account) => void;
  /** The connect control for this channel (OAuth button or WhatsApp tabs). */
  action: ReactNode;
}

export function ChannelCard({
  platform,
  accounts,
  loading,
  canManage,
  canSync,
  syncingAccountId,
  onSync,
  onDisconnect,
  action,
}: ChannelCardProps) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-center gap-3">
        <ChannelIcon platform={platform} size="lg" />
        <div>
          <h2 className="font-semibold">{PLATFORM_LABEL[platform]}</h2>
          <p className="text-xs text-muted">Meta · official OAuth</p>
        </div>
      </div>

      <p className="text-sm text-muted">{PLATFORM_BLURB[platform]}</p>
      <ScopeChips platform={platform} />

      <div className="flex-1 space-y-2">
        {loading && <Skeleton className="h-14 w-full" />}

        {accounts.map((account) => (
          <AccountRow
            key={account.id}
            account={account}
            canManage={canManage}
            canSync={canSync}
            syncing={syncingAccountId === account.id}
            onSync={() => onSync(account.id)}
            onDisconnect={() => onDisconnect(account)}
          />
        ))}

        {!loading && accounts.length === 0 && (
          <p className="rounded-lg border border-dashed border-line p-3 text-center text-xs text-muted">
            Not connected yet
          </p>
        )}
      </div>

      {action}
    </Card>
  );
}
