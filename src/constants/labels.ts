import type { AccountMode, Platform, Role } from '@/types';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  marketing: 'Marketing',
  agent: 'Support agent',
  analyst: 'Analyst',
};

export const ROLES = Object.keys(ROLE_LABEL) as Role[];

export const PLATFORM_LABEL: Record<Platform, string> = {
  facebook: 'Facebook & Messenger',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
};

export const PLATFORMS: Platform[] = ['facebook', 'instagram', 'whatsapp'];

export const MODE_LABEL: Record<AccountMode, string> = {
  oauth: 'OAuth',
  embedded_signup: 'Embedded Signup',
  sandbox: 'Sandbox test number',
};

export const PLATFORM_BLURB: Record<Platform, string> = {
  facebook:
    'Page comments and Messenger conversations. Sign in with Meta, then confirm exactly which Pages to connect.',
  instagram:
    'Comments and Direct messages for Instagram Professional accounts linked to your Pages.',
  whatsapp:
    'WhatsApp Business Cloud API via Meta Embedded Signup, with a sandbox test-number fallback.',
};
