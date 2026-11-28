import type { Platform } from '@/types';

/** Plain-language explanation of each Meta permission (shown as a tooltip on the Channels page). */
export const SCOPE_INFO: Record<string, string> = {
  pages_show_list: 'See which Pages you manage so you can choose what to connect.',
  pages_read_engagement: 'Read Page posts and comments.',
  pages_manage_posts: 'Manage posts and reply to comments on the Page.',
  pages_manage_messages: 'Read and send Messenger conversations for the Page.',
  pages_read_user_content: 'Read comments and content customers post on the Page.',
  instagram_basic: 'Read the Instagram Professional account profile and media.',
  instagram_manage_comments: 'Read and reply to comments on Instagram media.',
  instagram_manage_messages: 'Read and send Instagram Direct messages.',
  whatsapp_business_management: 'Manage the WhatsApp Business Account and phone numbers.',
  whatsapp_business_messaging: 'Send and receive WhatsApp messages.',
};

/**
 * Display-only copy of the permissions each flow requests.
 * The authoritative list lives in the `oauth-start` Edge Function.
 */
export const CHANNEL_SCOPES: Record<Platform, readonly string[]> = {
  facebook: [
    'pages_show_list',
    'pages_read_engagement',
    'pages_manage_posts',
    'pages_manage_messages',
    'pages_read_user_content',
  ],
  instagram: ['instagram_basic', 'instagram_manage_comments', 'instagram_manage_messages'],
  whatsapp: ['whatsapp_business_management', 'whatsapp_business_messaging'],
};
