export type WebhookOutcome = 'received' | 'processed' | 'ignored' | 'error';

export interface WebhookEvent {
  id: string;
  object: string;
  outcome: WebhookOutcome;
  error: string | null;
  signature_valid: boolean;
  received_at: string;
}
