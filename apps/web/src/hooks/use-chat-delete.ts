import { useEffect, useRef, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { BotMessage } from '@miolo/contracts';

const CHAT_DELETE_UNDO_MS = 8000;

export function useChatDelete(instanceId: string, botId: string, conversationId?: number) {
  const [pending, setPending] = useState<{ entryId: number; conversationId: number | undefined } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatDeleteSend = (deleting: { entryId: number; conversationId: number | undefined }) => {
    timer.current = null;
    setPending(null);
    void rpc.bots.deleteMessage({
      instanceId,
      botId,
      conversationId: deleting.conversationId,
      entryId: deleting.entryId,
    }).catch((error: unknown) => {
      setFailure(error instanceof Error ? error.message : 'The message could not be deleted.');
    });
  };

  const shown = pending !== null && pending.conversationId === conversationId ? pending.entryId : null;

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
  }, []);

  return {
    pending: shown,
    failure,
    visible: (messages: BotMessage[]) => (shown === null ? messages : messages.filter((message) => message.entryId !== shown)),
    remove: (entryId: number) => {
      if (timer.current && pending !== null) {
        clearTimeout(timer.current);
        chatDeleteSend(pending);
      }

      const deleting = { entryId, conversationId };

      setFailure(null);
      setPending(deleting);
      timer.current = setTimeout(() => chatDeleteSend(deleting), CHAT_DELETE_UNDO_MS);
    },
    undo: () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }

      timer.current = null;
      setPending(null);
    },
  };
}
