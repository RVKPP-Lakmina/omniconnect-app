import { Button, Modal } from '@/components/ui';
import type { Account } from '@/types';

interface DisconnectDialogProps {
  account: Account | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: (account: Account) => void;
}

export function DisconnectDialog({ account, loading, onCancel, onConfirm }: DisconnectDialogProps) {
  return (
    <Modal
      open={Boolean(account)}
      onOpenChange={(open) => !open && onCancel()}
      title={`Disconnect ${account?.display_name ?? ''}?`}
      description="The stored access token is permanently deleted and syncing stops. Existing conversations stay for your records."
    >
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" loading={loading} onClick={() => account && onConfirm(account)}>
          Disconnect
        </Button>
      </div>
    </Modal>
  );
}
