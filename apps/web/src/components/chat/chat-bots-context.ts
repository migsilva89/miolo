import { createContext } from 'react';
import type { BotSummary } from '@miolo/contracts';

export const ChatBotsContext = createContext<Map<string, BotSummary>>(new Map());
