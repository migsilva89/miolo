import { useEffect, useState } from 'react';
import type { BotMessage } from '@miolo/contracts';

export function useChatSearch(messages: BotMessage[], focusEntryId: number | null, isEnabled: boolean) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const [jumped, setJumped] = useState<number | null>(null);

  useEffect(() => {
    const chatSearchKey = (event: KeyboardEvent) => {
      if (!isEnabled || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'f') {
        return;
      }

      event.preventDefault();
      setIsOpen(true);
    };

    window.addEventListener('keydown', chatSearchKey);

    return () => window.removeEventListener('keydown', chatSearchKey);
  }, [isEnabled]);

  const needle = query.trim().toLowerCase();

  const matches = isOpen && needle
    ? messages.filter((message) => message.parts.some((part) => part.type === 'text' && part.text.toLowerCase().includes(needle))).map((message) => message.entryId)
    : [];

  const index = matches.length === 0 ? -1 : ((at % matches.length) + matches.length) % matches.length;
  const current = index < 0 ? null : matches[matches.length - 1 - index] ?? null;

  return {
    isOpen,
    query,
    count: matches.length,
    position: index + 1,
    focusId: current ?? jumped ?? focusEntryId,
    jump: setJumped,
    close: () => {
      setIsOpen(false);
      setQuery('');
      setAt(0);
    },
    search: (text: string) => {
      setQuery(text);
      setAt(0);
    },
    move: (step: number) => setAt(at + step),
  };
}
