import type { Platform } from './platform';

/** A Page or Instagram account Meta returned, shown for explicit confirmation. */
export interface PendingAsset {
  id: string;
  name: string;
  pageName: string;
  category: string | null;
  picture: string | null;
}

export interface AssetSelection {
  platform: Platform;
  assets: PendingAsset[];
  grantedScopes: string[];
  declinedScopes: string[];
}

export interface ConfirmAssetsResult {
  connected: string[];
  failed: { name: string; error: string }[];
}
