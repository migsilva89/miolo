import { randomUUID } from 'node:crypto';
import { phoneDeviceName, phoneHash, phoneSecret, phoneWrite } from './phone.utils';
import type { PhoneContext, PhoneRedeem } from '../../types/phone.types';

export function phoneActionRedeem(context: PhoneContext, { code, userAgent }: PhoneRedeem): string | null {
  const { deps, state } = context;
  const until = state.codes.get(code);

  state.codes.delete(code);

  if (!state.file.isOn || until === undefined || until <= Date.now()) {
    return null;
  }

  const key = phoneSecret();
  const now = Date.now();

  const device = {
    deviceId: randomUUID(),
    name: phoneDeviceName(userAgent),
    keyHash: phoneHash(key),
    pairedAt: now,
    lastSeenAt: now,
    push: null,
    muted: [],
  };

  state.file = { ...state.file, devices: [...state.file.devices, device] };
  phoneWrite(deps.dataDir, state.file);

  return key;
}
