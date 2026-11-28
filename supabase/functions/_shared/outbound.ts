// Sending a text reply through the right Meta endpoint for each channel / thread kind.
import { graph, ProviderError } from './graph.ts';
import type { Platform } from './webhook-parse.ts';

export interface OutboundTarget {
  platform: Platform;
  kind: 'dm' | 'comment';
  /** Comment id for comment threads. */
  externalThreadId: string;
  /** Messenger PSID / Instagram IGSID / WhatsApp number of the customer. */
  customerExternalId: string | null;
  /** Page id, Instagram business account id, or WhatsApp phone_number_id. */
  accountExternalId: string;
  /** Parent Page, needed to message through an Instagram account. */
  pageId: string | null;
}

interface GraphSendResponse {
  id?: string;
  message_id?: string;
  messages?: { id: string }[];
}

/**
 * Posts the reply to Meta and returns the provider's message id.
 *
 * Throws a `ProviderError`. A response that succeeds but carries no message id is reported as
 * ambiguous, because we cannot prove whether the message was delivered.
 */
export async function sendTextViaMeta(
  target: OutboundTarget,
  token: string,
  text: string,
): Promise<string> {
  const response = await post(target, token, text);
  const externalId = response.message_id ?? response.id ?? response.messages?.[0]?.id;

  if (!externalId) {
    throw new ProviderError('Meta accepted the request but returned no message id.', 'ambiguous');
  }

  return externalId;
}

function post(target: OutboundTarget, token: string, text: string): Promise<GraphSendResponse> {
  if (target.platform === 'whatsapp') {
    return graph(`${target.accountExternalId}/messages`, token, {
      method: 'POST',
      body: {
        messaging_product: 'whatsapp',
        to: target.customerExternalId,
        type: 'text',
        text: { body: text },
      },
    });
  }

  if (target.kind === 'comment') {
    const edge = target.platform === 'instagram' ? 'replies' : 'comments';

    return graph(`${target.externalThreadId}/${edge}`, token, {
      method: 'POST',
      body: { message: text },
    });
  }

  if (target.platform === 'instagram') {
    return graph(`${target.pageId}/messages`, token, {
      method: 'POST',
      body: { recipient: { id: target.customerExternalId }, message: { text } },
    });
  }

  return graph(`${target.accountExternalId}/messages`, token, {
    method: 'POST',
    body: {
      recipient: { id: target.customerExternalId },
      messaging_type: 'RESPONSE',
      message: { text },
    },
  });
}
