import { cn } from '@/lib/cn';

/** Animated placeholder shown while data loads. Purely decorative, so hidden from screen readers. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}
