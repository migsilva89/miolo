import { ChatNotice } from './chat-notice';
import type { BotChat } from '@miolo/contracts';

const CHAT_MEMORY_WORDS = {
  saved: 'added',
  updated: 'edited',
  forgotten: 'removed',
} as const;

interface ChatMemoryProps {
  notes: BotChat['memoryNotes'] | undefined;
}

export function ChatMemory({ notes }: ChatMemoryProps) {
  return (notes ?? []).map((note) => {
    const counts = (['saved', 'updated', 'forgotten'] as const)
      .map((action) => ({ action, count: note.changes.filter((change) => change.action === action).length }))
      .filter(({ count }) => count > 0)
      .map(({ action, count }) => `${count} ${CHAT_MEMORY_WORDS[action]}`);

    const text = note.changes.map((change) => {
      if (change.action === 'updated') {
        return `- **Edited:** ${change.text}\n  _was:_ ${change.previousText ?? ''}`;
      }

      return `- **${change.action === 'saved' ? 'Added' : 'Removed'}:** ${change.text}`;
    }).join('\n');

    return (
      <ChatNotice
        key={`${note.afterEntryId}/${text.length}`}
        label={`Bot memory changed · ${counts.join(' · ')}`}
        text={text}
      />
    );
  });
}
