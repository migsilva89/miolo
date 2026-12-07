import webpush from 'web-push';
import { PHONE_PUSH_SUBJECT, PHONE_PUSH_TTL_S } from './phone.constants';
import { phoneWrite } from './phone.utils';
import type { PhoneContext, PhonePushNotice } from '../../types/phone.types';

export async function phoneActionPushSend(context: PhoneContext, notice: PhonePushNotice): Promise<void> {
  const { deps, state } = context;
  const { vapid } = state.file;

  if (!state.file.isOn || !vapid) {
    return;
  }

  const payload = JSON.stringify(notice);
  const options = { TTL: PHONE_PUSH_TTL_S, vapidDetails: { subject: PHONE_PUSH_SUBJECT, publicKey: vapid.publicKey, privateKey: vapid.privateKey } };

  const gone = await Promise.all(state.file.devices.map(async (device) => {
    if (!device.push || (notice.bot !== null && device.muted.includes(notice.bot))) {
      return null;
    }

    try {
      await webpush.sendNotification(device.push, payload, options);

      return null;
    } catch (error) {
      const status = error instanceof webpush.WebPushError ? error.statusCode : 0;

      return status === 404 || status === 410 ? device.deviceId : null;
    }
  }));

  const ended = new Set(gone.filter((id) => id !== null));

  if (ended.size === 0) {
    return;
  }

  state.file = { ...state.file, devices: state.file.devices.map((device) => (ended.has(device.deviceId) ? { ...device, push: null } : device)) };
  phoneWrite(deps.dataDir, state.file);
}
