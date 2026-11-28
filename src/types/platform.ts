/** Supported messaging channels. Mirrors the `platform` enum in PostgreSQL. */
export type Platform = 'facebook' | 'instagram' | 'whatsapp';

/** Channels connected through Meta's OAuth dialog (WhatsApp uses Embedded Signup instead). */
export type OAuthPlatform = Extract<Platform, 'facebook' | 'instagram'>;
