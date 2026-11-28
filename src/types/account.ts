import type { Platform } from './platform';

export type AccountMode = 'oauth' | 'embedded_signup' | 'sandbox';
export type AccountStatus = 'connected' | 'needs_reauth' | 'disconnected';

/** A connected channel. Contains no credentials; those live server-side in Vault. */
export interface Account {
  id: string;
  workspace_id: string;
  platform: Platform;
  external_id: string;
  display_name: string;
  handle: string | null;
  avatar_url: string | null;
  mode: AccountMode;
  status: AccountStatus;
  created_at: string;
}
