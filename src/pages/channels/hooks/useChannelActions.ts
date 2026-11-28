import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSession } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { startEmbeddedSignup } from '@/lib/fbSdk';
import { queryKeys } from '@/lib/queryKeys';
import {
  completeWhatsAppSignup,
  disconnectAccount,
  startOAuth,
  syncAccount,
} from '@/services/channels';
import type { OAuthPlatform, Platform } from '@/types';

/** Everything the Channels page can do to a channel: connect, sync, disconnect. */
export function useChannelActions() {
  const { workspaceId } = useSession();
  const queryClient = useQueryClient();
  const [connecting, setConnecting] = useState<Platform | null>(null);

  const refreshAccounts = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.accounts(workspaceId) });

  /** Facebook / Instagram: full-page redirect to Meta's official OAuth dialog. */
  async function connectWithOAuth(platform: OAuthPlatform) {
    setConnecting(platform);

    try {
      const { url } = await startOAuth(workspaceId!, platform);

      location.assign(url);
    } catch (error) {
      toast.error(errorMessage(error));
      setConnecting(null);
    }
  }

  /** WhatsApp: Meta Embedded Signup popup, then server-side code exchange. */
  async function connectWhatsAppEmbedded() {
    setConnecting('whatsapp');

    try {
      const signup = await startEmbeddedSignup();
      const result = await completeWhatsAppSignup({ workspaceId: workspaceId!, ...signup });

      toast.success(`WhatsApp number ${result.phone} connected`);
      await refreshAccounts();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setConnecting(null);
    }
  }

  const sync = useMutation({
    mutationFn: (accountId: string) => syncAccount(workspaceId!, accountId),
    onSuccess: (result) => {
      const count = result.imported;

      toast.success(result.note ?? `Synced. ${count} new message${count === 1 ? '' : 's'}.`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(workspaceId) });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const disconnect = useMutation({
    mutationFn: (accountId: string) => disconnectAccount(workspaceId!, accountId),
    onSuccess: () => {
      toast.success('Channel disconnected. Its access token was deleted.');
      void refreshAccounts();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return {
    connecting,
    connectWithOAuth,
    connectWhatsAppEmbedded,
    sync,
    disconnect,
    refreshAccounts,
  };
}
