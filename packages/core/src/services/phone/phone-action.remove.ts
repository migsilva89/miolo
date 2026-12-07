import { phoneWrite } from './phone.utils';
import type { PhoneContext } from '../../types/phone.types';
import type { PhoneDeviceTarget } from '@miolo/contracts';

export function phoneActionRemove(context: PhoneContext, { deviceId }: PhoneDeviceTarget): void {
  const { deps, state } = context;
  const removed = state.file.devices.find((device) => device.deviceId === deviceId);

  if (!removed) {
    return;
  }

  state.file = { ...state.file, devices: state.file.devices.filter((device) => device !== removed) };
  phoneWrite(deps.dataDir, state.file);
  deps.onRemoved(removed.keyHash);
}
