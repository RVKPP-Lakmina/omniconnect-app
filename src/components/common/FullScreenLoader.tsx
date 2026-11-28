import { Skeleton } from '@/components/ui';

/** Shown while the auth session or memberships are loading. */
export function FullScreenLoader() {
  return (
    <div className="grid h-full place-items-center" role="status" aria-label="Loading">
      <div className="w-64 space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}
