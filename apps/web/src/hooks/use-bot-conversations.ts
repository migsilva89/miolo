import { useEffect, useState, useSyncExternalStore } from 'react';
import { chatSeenIsUnread, chatSeenRead } from '../components/chat/chat-seen.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { BotCloseMemoryChoice, BotConversation, InstanceSummary } from '@miolo/contracts';

const CONVERSATIONS_REFRESH_MS = 3000;

const CONVERSATIONS_FAILURE_MS = 5000;

const conversationsPicked = new Map<string, number>();

const conversationsListeners = new Set<() => void>();

function conversationsSubscribe(listener: () => void) {
  conversationsListeners.add(listener);

  return () => {
    conversationsListeners.delete(listener);
  };
}

function conversationsPick(botKey: string, id: number | null) {
  if (id === null) {
    conversationsPicked.delete(botKey);
  } else {
    conversationsPicked.set(botKey, id);
  }

  conversationsListeners.forEach((listener) => listener());
}

export function useBotConversationsPicked(instanceId: string, botId: string) {
  const botKey = `${instanceId}/${botId}`;
  const pickedId = useSyncExternalStore(conversationsSubscribe, () => conversationsPicked.get(botKey) ?? null);

  return { pickedId, pick: (id: number) => conversationsPick(botKey, id) };
}

export function useBotConversationsPick() {
  return (instanceId: string, botId: string, id: number) => conversationsPick(`${instanceId}/${botId}`, id);
}

export function useBotConversationsPickWaiting(instances: Pick<InstanceSummary, 'id' | 'bots'>[]) {
  return (instanceId: string, botId: string | null | undefined) => {
    const bot = instances.find((instance) => instance.id === instanceId)?.bots.find((candidate) => candidate.id === botId);

    if (!bot) {
      return;
    }

    const answeredId = chatSeenIsUnread(instanceId, bot, chatSeenRead()) ? bot.answeredConversationId : null;
    const waitingId = bot.askingConversationId ?? answeredId;

    if (waitingId !== null) {
      conversationsPick(`${instanceId}/${bot.id}`, waitingId);
    }
  };
}

function chatOrderRank(order: number[], id: number) {
  const at = order.indexOf(id);

  return at === -1 ? order.length : at;
}

export function useBotConversations(instanceId: string, botId: string) {
  const [conversations, setConversations] = useState<BotConversation[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const botKey = `${instanceId}/${botId}`;
  const activeId = useSyncExternalStore(conversationsSubscribe, () => conversationsPicked.get(botKey) ?? null);

  const pick = (next: { botKey: string; id: number } | null) => conversationsPick(next?.botKey ?? botKey, next?.id ?? null);

  useEffect(() => {
    let alive = true;

    const conversationsLoad = async () => {
      const loaded = await rpc.bots.conversations({ instanceId, botId }).catch(() => null);

      if (alive && loaded) {
        setConversations(loaded);
      }
    };

    void conversationsLoad();

    const timer = setInterval(() => void conversationsLoad(), CONVERSATIONS_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, tick]);

  useEffect(() => {
    if (!failure) {
      return undefined;
    }

    const timer = setTimeout(() => setFailure(null), CONVERSATIONS_FAILURE_MS);

    return () => clearTimeout(timer);
  }, [failure]);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;

  const conversationsAdded = (added: BotConversation) => {
    setConversations((shown) => [...shown.filter((conversation) => conversation.id !== added.id), added]);
    pick({ botKey, id: added.id });
    setFailure(null);
  };

  const conversationsFailed = (error: Error) => {
    setFailure(error instanceof TypeError ? 'Miolo did not answer. Try again.' : error.message);
  };

  const conversationsRefused = (error: Error) => {
    conversationsFailed(error);

    return false;
  };

  return {
    conversations,
    failure,
    conversationId: active && !active.isRoot ? active.id : undefined,
    activeId: active?.id ?? conversations.find((conversation) => conversation.isRoot)?.id ?? null,
    open: (conversationId: number) => pick({ botKey, id: conversationId }),
    create: async () => {
      await rpc.bots.newConversation({ instanceId, botId }).then(conversationsAdded, conversationsFailed);
    },
    branch: async (conversationId: number | undefined, entryId: number) => {
      await rpc.bots.fork({
        instanceId,
        botId,
        conversationId,
        entryId,
      }).then(conversationsAdded, conversationsFailed);
    },
    remove: async (conversationId: number, memory?: BotCloseMemoryChoice) => {
      const removed = await rpc.bots.deleteConversation({
        instanceId,
        botId,
        conversationId,
        memory,
      }).then(() => true, conversationsRefused);

      if (removed) {
        setConversations((shown) => shown.filter((conversation) => conversation.id !== conversationId));

        if (activeId === conversationId) {
          pick(null);
        }
      }

      setTick((count) => count + 1);
    },
    startOver: async (isBusy: boolean, memory?: BotCloseMemoryChoice) => {
      if (isBusy) {
        await rpc.bots.command({
          instanceId,
          botId,
          command: 'cancel',
          note: '',
        }).catch(conversationsFailed);
      }

      await rpc.bots.command({
        instanceId,
        botId,
        command: 'reset',
        note: '',
        memory,
      }).catch(conversationsFailed);
      pick(null);
      setTick((count) => count + 1);
    },
    move: async (order: number[]) => {
      setConversations((shown) => [...shown].sort((left, right) => chatOrderRank(order, left.id) - chatOrderRank(order, right.id)));
      await rpc.bots.moveConversations({
        instanceId,
        botId,
        order,
      }).catch(conversationsFailed);
      setTick((count) => count + 1);
    },
    rename: async (conversationId: number, name: string) => {
      setConversations((shown) => shown.map((conversation) => (conversation.id === conversationId ? { ...conversation, name } : conversation)));
      await rpc.bots.renameConversation({
        instanceId,
        botId,
        conversationId,
        name,
      }).catch(conversationsFailed);
      setTick((count) => count + 1);
    },
  };
}
