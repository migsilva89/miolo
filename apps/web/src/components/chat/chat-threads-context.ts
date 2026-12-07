import { createContext } from 'react';
import type { ChatThreads } from '../../types/chat.types';

export const ChatThreadsContext = createContext<ChatThreads>({ open: () => undefined, talks: [] });
