import { Loader2 } from 'lucide-react';
import { Button, Modal } from '@/components/ui';

interface ConfirmSendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipient: string;
  channel: string;
  text: string;
  sending: boolean;
  /** True when the last attempt got no answer from the server; the same request id is reused. */
  networkIssue: boolean;
  onConfirm: () => void;
}

export function ConfirmSendDialog({
  open,
  onOpenChange,
  recipient,
  channel,
  text,
  sending,
  networkIssue,
  onConfirm,
}: ConfirmSendDialogProps) {
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !sending && onOpenChange(next)}
      title="Send this reply?"
      description={`To ${recipient} on ${channel}. This goes out to a real customer and can't be unsent.`}
    >
      <blockquote className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 text-sm">
        {text}
      </blockquote>

      {networkIssue && (
        <p role="alert" className="mt-3 rounded-lg bg-amber-500/10 p-3 text-xs text-warn">
          We couldn't reach the server, so we don't know whether this was sent.{' '}
          <b>Pressing send again is safe</b>: the same request id is reused, so it can't be
          delivered twice.
        </p>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={sending}>
          Cancel
        </Button>
        <Button onClick={onConfirm} loading={sending}>
          {networkIssue ? 'Retry safely' : 'Send reply'}
        </Button>
      </div>

      {sending && (
        <span className="sr-only" role="status">
          <Loader2 className="animate-spin" />
          Sending…
        </span>
      )}
    </Modal>
  );
}
