// Single source of truth: the browser uses the exact same 24-hour window logic as the
// `send-reply` Edge Function, so the UI can never disagree with the server.
export {
  REPLY_WINDOW_MS,
  replyWindowOpen,
  windowRemainingMs,
} from '../../supabase/functions/_shared/window';
