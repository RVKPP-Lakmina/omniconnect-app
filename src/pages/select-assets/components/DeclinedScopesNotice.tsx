import { ShieldAlert } from 'lucide-react';

/** Warns that the user declined some permissions, and which features that limits. */
export function DeclinedScopesNotice({ scopes }: { scopes: string[] }) {
  if (scopes.length === 0) return null;

  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden />
      <div>
        <p className="font-medium">Some permissions were declined</p>
        <p className="mt-1 text-muted">
          Features that need them will be limited: {scopes.join(', ')}. You can reconnect later to
          grant them.
        </p>
      </div>
    </div>
  );
}
