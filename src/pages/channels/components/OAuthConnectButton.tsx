import { Button } from '@/components/ui';
import type { Account, OAuthPlatform } from '@/types';

interface OAuthConnectButtonProps {
  platform: OAuthPlatform;
  accounts: Account[];
  disabled: boolean;
  loading: boolean;
  onClick: () => void;
}

export function OAuthConnectButton({
  platform,
  accounts,
  disabled,
  loading,
  onClick,
}: OAuthConnectButtonProps) {
  const hasConnected = accounts.some((account) => account.status === 'connected');
  const noun = platform === 'facebook' ? 'Page' : 'account';
  const label = hasConnected
    ? `Connect another ${noun}`
    : platform === 'facebook'
      ? 'Connect with Facebook'
      : 'Connect with Instagram';

  return (
    <Button
      variant={platform === 'facebook' ? 'facebook' : 'primary'}
      disabled={disabled}
      loading={loading}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}
