import { Check } from 'lucide-react';
import { InitialsAvatar } from '@/components/common';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { PendingAsset, Platform } from '@/types';

interface AssetRowProps {
  asset: PendingAsset;
  platform: Platform;
  selected: boolean;
  onToggle: () => void;
}

export function AssetRow({ asset, platform, selected, onToggle }: AssetRowProps) {
  const isInstagram = platform === 'instagram';

  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-4 p-4 transition-colors',
        selected ? 'bg-brand-soft' : 'hover:bg-surface-2',
      )}
    >
      <input
        type="checkbox"
        className="h-4 w-4 accent-[var(--brand)]"
        checked={selected}
        onChange={onToggle}
      />

      {asset.picture ? (
        <img
          src={asset.picture}
          alt=""
          className="h-11 w-11 rounded-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <InitialsAvatar name={asset.name} size="lg" />
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{isInstagram ? `@${asset.name}` : asset.name}</p>
        <p className="truncate text-xs text-muted">
          {isInstagram ? `Linked to Page ${asset.pageName}` : (asset.category ?? 'Facebook Page')}
        </p>
      </div>

      <span className="font-mono text-[11px] text-muted">{asset.id}</span>

      {selected && (
        <Badge tone="brand">
          <Check className="h-3 w-3" />
          Selected
        </Badge>
      )}
    </label>
  );
}
