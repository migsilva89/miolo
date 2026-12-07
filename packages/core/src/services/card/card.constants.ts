import type { CardState } from '@miolo/contracts';

export const CARD_NO_STATE: CardState = { level: 'calm', reason: '' };

export const CARD_OFF: CardState = { level: 'calm', reason: 'Turned off' };

export const CARD_STARTING: CardState = { level: 'busy', reason: 'starting' };

export const CARD_TICK_MS = 15_000;

export const CARD_REFRESH_MS = 60_000;

export const CARD_ROUND_SLACK_MS = 5000;
