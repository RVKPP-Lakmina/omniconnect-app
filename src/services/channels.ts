import { invoke } from '@/lib/api';
import type { AssetSelection, ConfirmAssetsResult, OAuthPlatform } from '@/types';

/** Step 1 of Facebook / Instagram connect: returns the Meta dialog URL to redirect to. */
export function startOAuth(workspaceId: string, platform: OAuthPlatform) {
  return invoke<{ url: string }>('oauth-start', { workspaceId, platform });
}

/** What Meta returned after authorization (names and ids only; never tokens). */
export function getAssetSelection(workspaceId: string, selectionId: string) {
  return invoke<AssetSelection>('get-selection', { workspaceId, selectionId });
}

export function confirmAssets(workspaceId: string, selectionId: string, assetIds: string[]) {
  return invoke<ConfirmAssetsResult>('confirm-assets', { workspaceId, selectionId, assetIds });
}

interface WhatsAppSignupInput {
  workspaceId: string;
  code: string;
  wabaId?: string;
  phoneNumberId?: string;
}

export function completeWhatsAppSignup(input: WhatsAppSignupInput) {
  return invoke<{ phone: string }>('whatsapp-signup', { ...input });
}

interface SandboxInput {
  workspaceId: string;
  wabaId: string;
  phoneNumberId: string;
}

/** Meta Sandbox test-number fallback. The access token is a server-side secret. */
export function connectSandboxNumber(input: SandboxInput) {
  return invoke<{ phone: string }>('whatsapp-sandbox', { ...input });
}

export function syncAccount(workspaceId: string, accountId: string) {
  return invoke<{ imported: number; note?: string }>('sync-channel', { workspaceId, accountId });
}

export function disconnectAccount(workspaceId: string, accountId: string) {
  return invoke('disconnect-account', { workspaceId, accountId });
}
