import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSession } from '@/hooks';
import { ApiError, errorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { sendReply } from '@/services/replies';
import type { Conversation } from '@/types';

/** The text the user confirmed, paired with its idempotency key. */
interface SendAttempt {
  operationId: string;
  text: string;
}

/**
 * Reply composer state and the safe-send flow:
 *  1. The user writes a reply and asks to send; a confirmation dialog opens.
 *  2. A fresh `operationId` is created for that exact text (kept if the text is unchanged).
 *  3. If the network fails before the server answers, the SAME id is reused on retry, so Meta can
 *     never receive the message twice. If the server answers with an error, the attempt is dropped.
 */
export function useReplyComposer(conversation: Conversation) {
  const { workspaceId } = useSession();
  const queryClient = useQueryClient();

  const [text, setText] = useState('');
  const [attempt, setAttempt] = useState<SendAttempt | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [networkIssue, setNetworkIssue] = useState(false);

  function requestConfirmation() {
    const trimmed = text.trim();

    if (!trimmed) return;

    // Only mint a new key when the text changed; otherwise keep the one already in flight.
    if (attempt?.text !== trimmed) {
      setAttempt({ operationId: crypto.randomUUID(), text: trimmed });
    }

    setConfirmOpen(true);
  }

  async function refreshAfterSend() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.messages(conversation.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations(workspaceId) }),
    ]);
  }

  async function send() {
    if (!attempt) return;

    setSending(true);
    setNetworkIssue(false);

    try {
      const result = await sendReply({
        workspaceId: workspaceId!,
        conversationId: conversation.id,
        operationId: attempt.operationId,
        text: attempt.text,
      });

      announceResult(result.status, result.error);
      setAttempt(null);
      setText('');
      setConfirmOpen(false);
      await refreshAfterSend();
    } catch (error) {
      const serverAnswered = error instanceof ApiError && error.status !== undefined;

      if (serverAnswered) {
        // A definite failure: drop the attempt so the next send gets a new key.
        toast.error(errorMessage(error));
        setAttempt(null);
        setConfirmOpen(false);
      } else {
        // No answer from the server: keep the SAME key so retrying is safe.
        setNetworkIssue(true);
      }
    } finally {
      setSending(false);
    }
  }

  return {
    text,
    setText,
    pendingText: attempt?.text ?? '',
    confirmOpen,
    setConfirmOpen,
    sending,
    networkIssue,
    requestConfirmation,
    send,
  };
}

function announceResult(status: string, error?: string) {
  if (status === 'uncertain') {
    toast.warning(
      error ?? 'Delivery could not be confirmed. Check the platform before resending.',
      { duration: 9000 },
    );
  } else if (status === 'sent') {
    toast.success('Reply sent');
  } else {
    toast.message(`Reply status: ${status}`);
  }
}
