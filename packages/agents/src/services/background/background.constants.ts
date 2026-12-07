import { defineDoc } from '@earendil-works/pi-durable';
import type { BackgroundDocument } from '../../types/background.types';

export const backgroundDocument = defineDoc<BackgroundDocument>({
  kind: 'miolo.background',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ commands: [] }),
  checkpointWhen: () => false,
});

export const BACKGROUND_TOOL = 'shell_background';

export const BACKGROUND_STOP_TOOL = 'shell_background_stop';

export const BACKGROUND_MESSAGE = 'miolo.background-message';

export const BACKGROUND_MAX = 4;

export const BACKGROUND_MINUTES = 30;

export const BACKGROUND_TAIL_LINES = 40;

export const BACKGROUND_TAIL_BYTES = 64_000;

export const BACKGROUND_KEPT = 20;

export const BACKGROUND_STOP_GRACE_MS = 2_000;
