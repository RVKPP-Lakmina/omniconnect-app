import { cn } from '@/lib/cn';
import { initials } from '@/lib/text';

type AvatarSize = 'sm' | 'md' | 'lg';
type AvatarTone = 'neutral' | 'brand';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-xs',
  lg: 'h-11 w-11 text-sm',
};

const TONE_CLASSES: Record<AvatarTone, string> = {
  neutral: 'bg-surface-2 text-muted',
  brand: 'bg-brand-soft text-brand',
};

interface InitialsAvatarProps {
  name: string;
  size?: AvatarSize;
  tone?: AvatarTone;
  className?: string;
}

export function InitialsAvatar({
  name,
  size = 'md',
  tone = 'neutral',
  className,
}: InitialsAvatarProps) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold',
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
