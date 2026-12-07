import { existsSync } from 'node:fs';
import { SERVICE_BUILT, SERVICE_PACKAGE } from './service.constants';

export function serviceCheckoutGone(): boolean {
  return !SERVICE_BUILT && !existsSync(SERVICE_PACKAGE);
}
