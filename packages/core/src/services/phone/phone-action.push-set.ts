import { phoneActionPushKey } from './phone-action.push-key';
import { phoneHash, phoneWrite } from './phone.utils';
import type { PhoneContext, PhoneDeviceKey } from '../../types/phone.types';
import type { PhonePushInput, PhonePushState } from '@miolo/contracts';

export function phoneActionPushSet(context: PhoneContext, { key, subscription }: PhoneDeviceKey & PhonePushInput): PhonePushState {
  const { deps, state } = context;
  const keyHash = phoneHash(key);
  const publicKey = phoneActionPushKey(context);

  state.file = {
    ...state.file,
    devices: state.file.devices.map((device) => (device.keyHash === keyHash ? { ...device, push: subscription } : device)),
  };
  phoneWrite(deps.dataDir, state.file);

  const device = state.file.devices.find((each) => each.keyHash === keyHash);

  return { publicKey, isOn: subscription !== null && device !== undefined, muted: device?.muted ?? [] };
}
