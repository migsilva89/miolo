import webpush from 'web-push';
import { phoneWrite } from './phone.utils';
import type { PhoneContext } from '../../types/phone.types';

export function phoneActionPushKey(context: PhoneContext): string {
  const { deps, state } = context;

  if (!state.file.vapid) {
    state.file = { ...state.file, vapid: webpush.generateVAPIDKeys() };
    phoneWrite(deps.dataDir, state.file);
  }

  return state.file.vapid?.publicKey ?? '';
}
