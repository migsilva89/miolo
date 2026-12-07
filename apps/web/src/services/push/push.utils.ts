import { rpc } from '../rpc/rpc.client';
import { PUSH_WORKER } from './push.constants';
import type { PhonePushSubscription } from '@miolo/contracts';

export function pushCanAsk(): boolean {
  return Object.hasOwn(window, 'PushManager') && Object.hasOwn(window, 'Notification') && Boolean(navigator.serviceWorker);
}

export function pushIsInstalled(): boolean {
  return matchMedia('(display-mode: standalone)').matches;
}

function pushKeyBytes(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(`${key}${'='.repeat((4 - (key.length % 4)) % 4)}`.replaceAll('-', '+').replaceAll('_', '/'));

  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

function pushSubscriptionOf(subscription: PushSubscription): PhonePushSubscription {
  const json = subscription.toJSON();

  return { endpoint: subscription.endpoint, keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' } };
}

export function pushWorkerStart(): void {
  if (Object.hasOwn(Navigator.prototype, 'serviceWorker')) {
    void navigator.serviceWorker.register(PUSH_WORKER).catch(() => null);
  }
}

export async function pushTurnOn(): Promise<string | null> {
  if (!pushCanAsk()) {
    return 'This browser cannot show notifications.';
  }

  if (await Notification.requestPermission() !== 'granted') {
    return 'Notifications are blocked. Allow them for Miolo in the phone\'s settings.';
  }

  const registration = await navigator.serviceWorker.register(PUSH_WORKER);
  const { publicKey } = await rpc.phone.push();
  const found = await registration.pushManager.getSubscription();
  const subscription = found ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKeyBytes(publicKey) });

  await rpc.phone.pushSet({ subscription: pushSubscriptionOf(subscription) });

  return null;
}

export async function pushTurnOff(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration(PUSH_WORKER);

  await (await registration?.pushManager.getSubscription())?.unsubscribe();
  await rpc.phone.pushSet({ subscription: null });
}
