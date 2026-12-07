import { phoneActionPushKey } from './phone-action.push-key';
import { phoneHash, phoneWrite } from './phone.utils';
import type { PhoneContext, PhoneDeviceKey } from '../../types/phone.types';
import type { PhonePushMute, PhonePushState } from '@miolo/contracts';

export function phoneActionPushMute(context: PhoneContext, { key, bot, isMuted }: PhoneDeviceKey & PhonePushMute): PhonePushState {
  const { deps, state } = context;
  const keyHash = phoneHash(key);
  const publicKey = phoneActionPushKey(context);

  state.file = {
    ...state.file,
    devices: state.file.devices.map((device) => (device.keyHash === keyHash
      ? { ...device, muted: isMuted ? [...new Set([...device.muted, bot])] : device.muted.filter((each) => each !== bot) }
      : device)),
  };
  phoneWrite(deps.dataDir, state.file);

  const device = state.file.devices.find((each) => each.keyHash === keyHash);

  return { publicKey, isOn: device?.push !== null && device !== undefined, muted: device?.muted ?? [] };
}
