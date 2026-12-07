import { PHONE_SEEN_MS } from './phone.constants';
import { phoneHash, phoneWrite } from './phone.utils';
import type { PhoneContext, PhoneDeviceKey } from '../../types/phone.types';

export function phoneQueryDevice(context: PhoneContext, { key }: PhoneDeviceKey): boolean {
  const { deps, state } = context;

  if (!state.file.isOn) {
    return false;
  }

  const keyHash = phoneHash(key);
  const device = state.file.devices.find((each) => each.keyHash === keyHash);

  if (device && Date.now() - device.lastSeenAt > PHONE_SEEN_MS) {
    device.lastSeenAt = Date.now();
    phoneWrite(deps.dataDir, state.file);
  }

  return device !== undefined;
}
