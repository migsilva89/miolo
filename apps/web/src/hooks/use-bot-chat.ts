import { useEffect, useEffectEvent, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import { rpcDropped, rpcLineBack, rpcLineState, rpcLineWatch } from '../services/rpc/rpc.utils';
import { settingsFailure } from '../types/settings.types';
import type { ChatSecretSave } from '../types/chat.types';
import type { BotAttachmentUpload, BotChat, BotCommand } from '@miolo/contracts';

const BOT_RETRY_MS = 1500;

export function useBotChat(instanceId: string, botId: string, conversationId: number | undefined, onFrame?: (frame: BotChat) => void) {
  const [chat, setChat] = useState<BotChat | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const botFailed = (error: Error) => {
    if (rpcDropped(error)) {
      return;
    }

    const fields = settingsFailure.safeParse(error);

    setFailure(fields.success ? Object.values(fields.data.data.fields).map((field) => field.message).join(' ') : error.message);
  };

  const botFrame = useEffectEvent((frame: BotChat) => onFrame?.(frame));

  useEffect(() => rpcLineWatch(() => {
    if (rpcLineState() === 'connected') {
      setFailure(null);
    }
  }), []);

  useEffect(() => {
    const watching = new AbortController();

    const botWatch = async (): Promise<void> => {
      for await (const frame of await rpc.bots.watch({
        instanceId,
        botId,
        conversationId,
      }, { signal: watching.signal })) {
        if (watching.signal.aborted) {
          return;
        }

        setChat(frame);
        setFailure(null);
        botFrame(frame);
      }
    };

    const botKeep = async (): Promise<void> => {
      await botWatch().catch((error: unknown) => {
        if (!watching.signal.aborted && error instanceof Error) {
          botFailed(error);
        }
      });

      if (!watching.signal.aborted) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, BOT_RETRY_MS);
        });
        await botKeep();
      }
    };

    void botKeep();

    return () => watching.abort();
  }, [instanceId, botId, conversationId]);

  const send = async (text: string, attachments: BotAttachmentUpload[] = [], hint = '') => {
    const input = { instanceId, botId, conversationId, text, hint, attachments, requestId: `${Date.now()}-${Math.random().toString(36).slice(2)}` };

    try {
      await rpc.bots.send(input).catch(async (error: unknown) => {
        if (!(error instanceof Error) || !rpcDropped(error)) {
          throw error;
        }

        await rpcLineBack();
        await rpc.bots.send(input);
      });

      return true;
    } catch (error) {
      if (error instanceof Error) {
        botFailed(error);
      }

      return false;
    }
  };

  const command = async (name: BotCommand, note: string) => {
    await rpc.bots.command({
      instanceId,
      botId,
      conversationId,
      command: name,
      note,
    }).catch(botFailed);
  };

  const queue = async (submissionId: number, action: 'now' | 'remove') => {
    await rpc.bots.queue({
      instanceId,
      botId,
      conversationId,
      submissionId,
      action,
    }).catch(botFailed);
  };

  const stop = async () => {
    await rpc.bots.stop({
      instanceId,
      botId,
      conversationId,
    }).catch(botFailed);
  };

  const answer = async (questionId: number, reply: 'yes' | 'no' | 'always') => {
    await rpc.bots.answer({
      instanceId,
      botId,
      conversationId,
      questionId,
      answer: reply,
    }).catch(botFailed);
  };

  const reply = async (questionId: number, choices: string[], other: string | null) => {
    await rpc.bots.reply({
      instanceId,
      botId,
      conversationId,
      questionId,
      choices,
      other,
    }).catch(botFailed);
  };

  const react = async (entryId: number, emoji: string, isPresent: boolean) => {
    await rpc.bots.react({
      instanceId,
      botId,
      conversationId,
      entryId,
      emoji,
      isPresent,
    }).catch(botFailed);
  };

  const pin = async (entryId: number, isPinned: boolean) => {
    await rpc.bots.pin({
      instanceId,
      botId,
      conversationId,
      entryId,
      isPinned,
    }).catch(botFailed);
  };

  const answerSecret = async (questionId: number, value: string | null, scope: 'space' | 'bot') => {
    await rpc.bots.secrets.answer({
      instanceId,
      botId,
      conversationId,
      questionId,
      value,
      scope,
    }).catch(botFailed);
  };

  const answerAccount = async (questionId: number, accountId: string | null) => {
    await rpc.bots.secrets.account({
      instanceId,
      botId,
      conversationId,
      questionId,
      accountId,
    }).catch(botFailed);
  };

  const saveSecret = async (secret: ChatSecretSave) => rpc.bots.secrets.save({
    instanceId,
    botId,
    ...secret,
  }).then(() => true, () => false);

  return { chat, failure, send, stop, queue, command, answer, reply, react, pin, answerSecret, answerAccount, saveSecret };
}
