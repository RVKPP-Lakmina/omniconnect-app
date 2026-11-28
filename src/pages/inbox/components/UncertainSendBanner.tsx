import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui';

interface UncertainSendBannerProps {
  canResolve: boolean;
  onResolve: (delivered: boolean) => void;
}

/** Shown when Meta did not confirm a send. Sending stays paused until an admin reviews it. */
export function UncertainSendBanner({ canResolve, onResolve }: UncertainSendBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 border-b border-red-500/30 bg-red-500/5 px-4 py-3 text-sm"
    >
      <AlertTriangle className="h-5 w-5 shrink-0 text-bad" aria-hidden />

      <p className="min-w-0 flex-1">
        <b>Last reply: delivery unconfirmed.</b> Meta didn't answer in time, so we paused sending
        instead of risking a duplicate. Check the conversation on the platform, then mark the
        outcome.
      </p>

      {canResolve ? (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => onResolve(true)}>
            It was delivered
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onResolve(false)}>
            It was not delivered
          </Button>
        </div>
      ) : (
        <span className="text-xs text-muted">An admin must review it.</span>
      )}
    </div>
  );
}
