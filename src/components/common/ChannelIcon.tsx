import { cn } from '@/lib/cn';
import type { Platform } from '@/types';

type IconSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<IconSize, string> = {
  sm: 'h-5 w-5',
  md: 'h-8 w-8',
  lg: 'h-11 w-11',
};

const BACKGROUND_CLASSES: Record<Platform, string> = {
  facebook: 'bg-fb',
  instagram: 'ig-gradient',
  whatsapp: 'bg-wa',
};

/** Brand marks drawn as inline SVG, so there are no external image assets to load. */
function Glyph({ platform }: { platform: Platform }) {
  if (platform === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[58%] w-[58%]" aria-hidden>
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3Z" />
      </svg>
    );
  }

  if (platform === 'instagram') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-[58%] w-[58%]"
        aria-hidden
      >
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[60%] w-[60%]"
      aria-hidden
    >
      <path d="M3 21l1.65-4.95A8.5 8.5 0 1 1 8 19.35L3 21Z" />
      <path
        d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.9-1-.9.7c-.9-.4-1.6-1.1-2-2l.7-.9-1-1.9L9 9.5Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

interface ChannelIconProps {
  platform: Platform;
  size?: IconSize;
  className?: string;
}

export function ChannelIcon({ platform, size = 'md', className }: ChannelIconProps) {
  return (
    <span
      role="img"
      aria-label={platform}
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-lg text-white',
        BACKGROUND_CLASSES[platform],
        SIZE_CLASSES[size],
        className,
      )}
    >
      <Glyph platform={platform} />
    </span>
  );
}
