import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorCardProps {
  message: string;
  title?: string;
  action?: ReactNode;
}

export function ErrorCard({ message, title = 'Something went wrong', action }: ErrorCardProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-bad" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-sm text-muted">{message}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}
