import { defineDoc } from '@earendil-works/pi-durable';
import type { PinDocument } from '../../types/pin.types';

export const PIN_MAX = 20;

export const pinDocument = defineDoc<PinDocument>({
  kind: 'miolo.pins',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ pins: [] }),
  checkpointWhen: () => false,
});
