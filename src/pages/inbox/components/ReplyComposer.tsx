import type { FormEvent, KeyboardEvent } from 'react';
import { Lock, Send } from 'lucide-react';
import { Button } from '@/components/ui';

interface ReplyComposerProps {
  customerName: string;
  text: string;
  onTextChange: (text: string) => void;
  onSubmit: () => void;
  /** When non-empty the composer is locked and this explains why. */
  blockedReason: string;
}

export function ReplyComposer({
  customerName,
  text,
  onTextChange,
  onSubmit,
  blockedReason,
}: ReplyComposerProps) {
  if (blockedReason) {
    return (
      <footer className="border-t border-line bg-surface p-3">
        <p className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-3 text-sm text-muted">
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          {blockedReason}
        </p>
      </footer>
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <footer className="border-t border-line bg-surface p-3">
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          placeholder={`Reply to ${customerName}…`}
          aria-label="Reply"
          className="min-h-[3rem] flex-1 resize-none rounded-xl border border-line bg-surface px-3 py-2 text-sm focus-visible:border-brand"
        />
        <Button type="submit" size="lg" disabled={!text.trim()}>
          <Send className="h-4 w-4" />
          Send
        </Button>
      </form>

      <p className="mt-1.5 px-1 text-[11px] text-muted">
        Ctrl/⌘ + Enter to review · you'll confirm before anything is sent
      </p>
    </footer>
  );
}
