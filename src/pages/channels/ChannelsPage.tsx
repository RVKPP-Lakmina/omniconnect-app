import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common';
import { Button, ErrorCard } from '@/components/ui';
import { PLATFORMS } from '@/constants/labels';
import { useAccounts, usePermissions } from '@/hooks';
import { errorMessage } from '@/lib/api';
import type { Account, OAuthPlatform, Platform } from '@/types';
import { ChannelCard } from './components/ChannelCard';
import { DisconnectDialog } from './components/DisconnectDialog';
import { OAuthConnectButton } from './components/OAuthConnectButton';
import { WhatsAppConnect } from './components/WhatsAppConnect';
import { useChannelActions } from './hooks/useChannelActions';

export function ChannelsPage() {
  const [params, setParams] = useSearchParams();
  const { canManageChannels, canSync } = usePermissions();
  const accounts = useAccounts();
  const actions = useChannelActions();
  const [accountToDisconnect, setAccountToDisconnect] = useState<Account | null>(null);

  const oauthError = params.get('error');
  const justConnected = params.get('connected');

  useEffect(() => {
    if (justConnected) toast.success('Channel connected');
  }, [justConnected]);

  const accountsFor = (platform: Platform) =>
    (accounts.data ?? []).filter((account) => account.platform === platform);

  function renderAction(platform: Platform) {
    if (platform === 'whatsapp') {
      return (
        <WhatsAppConnect
          canManage={canManageChannels}
          loading={actions.connecting === 'whatsapp'}
          onEmbeddedSignup={actions.connectWhatsAppEmbedded}
          onSandboxConnected={actions.refreshAccounts}
        />
      );
    }

    return (
      <OAuthConnectButton
        platform={platform as OAuthPlatform}
        accounts={accountsFor(platform)}
        disabled={!canManageChannels}
        loading={actions.connecting === platform}
        onClick={() => actions.connectWithOAuth(platform as OAuthPlatform)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <PageHeader
        title="Channels"
        description="Connect the business accounts this workspace answers on. This is separate from your app login: each channel uses its own Meta authorization, and its access token is stored encrypted on the server. You will never see or paste a token."
      />

      {oauthError && (
        <ErrorCard
          title="Connection didn't complete"
          message={oauthError}
          action={
            <Button size="sm" variant="secondary" onClick={() => setParams({})}>
              Dismiss
            </Button>
          }
        />
      )}

      {!canManageChannels && (
        <div
          role="note"
          className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden />
          Only workspace admins can connect or disconnect channels.
        </div>
      )}

      {accounts.error && (
        <ErrorCard
          message={errorMessage(accounts.error)}
          action={
            <Button size="sm" variant="secondary" onClick={() => accounts.refetch()}>
              Retry
            </Button>
          }
        />
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {PLATFORMS.map((platform) => (
          <ChannelCard
            key={platform}
            platform={platform}
            accounts={accountsFor(platform)}
            loading={accounts.isLoading}
            canManage={canManageChannels}
            canSync={canSync}
            syncingAccountId={actions.sync.isPending ? (actions.sync.variables ?? null) : null}
            onSync={(accountId) => actions.sync.mutate(accountId)}
            onDisconnect={setAccountToDisconnect}
            action={renderAction(platform)}
          />
        ))}
      </div>

      <DisconnectDialog
        account={accountToDisconnect}
        loading={actions.disconnect.isPending}
        onCancel={() => setAccountToDisconnect(null)}
        onConfirm={(account) =>
          actions.disconnect.mutate(account.id, { onSuccess: () => setAccountToDisconnect(null) })
        }
      />
    </div>
  );
}
