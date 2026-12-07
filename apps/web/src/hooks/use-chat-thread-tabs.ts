import { useState } from 'react';
import { chatThreadTabsSaved } from '../types/chat.types';
import type { ChatThreadTabsChat } from '../types/chat.types';

function chatThreadTabsRead(key: string): number[] {
  try {
    return chatThreadTabsSaved.parse(JSON.parse(localStorage.getItem(key) ?? '[]'));
  } catch {
    return [];
  }
}

export function useChatThreadTabs(instanceId: string, botId: string, tabs: ChatThreadTabsChat) {
  const key = `miolo.chat.${instanceId}.${botId}.threads`;
  const [saved, setSaved] = useState(() => ({ key, ids: chatThreadTabsRead(key) }));
  const kept = saved.key === key ? saved.ids : chatThreadTabsRead(key);
  const shown = tabs.conversations.find((conversation) => conversation.thread !== null && conversation.id === tabs.activeId);

  const keptSave = (ids: number[]) => {
    localStorage.setItem(key, JSON.stringify(ids));
    setSaved({ key, ids });
  };

  return {
    kept: shown && !kept.includes(shown.id) ? [...kept, shown.id] : kept,
    shown,
    open: (id: number) => {
      const opened = tabs.conversations.find((conversation) => conversation.id === id);
      const isThread = opened === undefined || opened.thread !== null;
      const added = [shown?.id, isThread ? id : undefined].filter((candidate): candidate is number => candidate !== undefined && !kept.includes(candidate));

      if (added.length > 0) {
        keptSave([...kept, ...new Set(added)]);
      }

      tabs.open(id);
    },
    close: (id: number) => {
      keptSave(kept.filter((keptId) => keptId !== id));

      const root = tabs.conversations.find((conversation) => conversation.isRoot);

      if (id === tabs.activeId && root) {
        tabs.open(root.id);
      }
    },
  };
}
