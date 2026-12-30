import type { BotConversation } from '@miolo/contracts';

const CHAT_TABS_RECENT = 4;

export function chatTabsSplit(all: BotConversation[], activeId: number | null, kept: number[]) {
  const chatTabsIsTab = (conversation: BotConversation) => conversation.asking || conversation.id === activeId || kept.includes(conversation.id);
  const conversations = all.filter((conversation) => conversation.thread === null || chatTabsIsTab(conversation));

  const recent = conversations
    .filter((conversation) => !conversation.isRoot && conversation.thread === null)
    .sort((left, right) => right.createdAt - left.createdAt || right.id - left.id)
    .slice(0, CHAT_TABS_RECENT)
    .map((conversation) => conversation.id);

  const asking = conversations.filter((conversation) => conversation.asking).map((conversation) => conversation.id);
  const shown = new Set([...recent, ...asking, ...kept, ...(activeId === null ? [] : [activeId])]);

  return {
    tabs: conversations.filter((conversation) => conversation.isRoot || shown.has(conversation.id)),
    hidden: conversations.filter((conversation) => !conversation.isRoot && !shown.has(conversation.id)),
  };
}

export function chatTabsMoved(all: BotConversation[], draggedId: number, targetId: number): number[] {
  const ids = all.filter((conversation) => conversation.thread === null).map((conversation) => conversation.id);
  const from = ids.indexOf(draggedId);
  const to = ids.indexOf(targetId);

  if (from === -1 || to === -1) {
    return ids;
  }

  ids.splice(from, 1);
  ids.splice(to, 0, draggedId);

  return ids;
}

export function chatTabsDropSide(tabs: BotConversation[], draggedId: number | null, index: number): 'before' | 'after' | undefined {
  const from = tabs.findIndex((tab) => tab.id === draggedId);

  if (from === -1 || from === index) {
    return undefined;
  }

  return from < index ? 'after' : 'before';
}

export function chatTabsFocus(node: HTMLInputElement | null) {
  if (!node || document.activeElement === node) {
    return;
  }

  node.focus();
  node.select();
}
