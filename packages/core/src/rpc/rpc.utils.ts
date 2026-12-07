import { timingSafeEqual } from 'node:crypto';
import { LOCK_TOKEN_COOKIE } from '../services/lock/lock.constants';
import { PHONE_DEVICE_COOKIE } from '../services/phone/phone.constants';

function rpcSame(given: string, token: string): boolean {
  const left = Buffer.from(given);
  const right = Buffer.from(token);

  return left.length === right.length && timingSafeEqual(left, right);
}

export function rpcAuthorized(headers: Headers | undefined, token: string, isDevice: (key: string) => boolean = () => false): boolean {
  const bearer = headers?.get('authorization')?.replace(/^Bearer /u, '');
  const cookies = new Bun.CookieMap(headers?.get('cookie') ?? '');
  const given = bearer ?? cookies.get(LOCK_TOKEN_COOKIE);
  const device = cookies.get(PHONE_DEVICE_COOKIE);

  return (given !== null && rpcSame(given, token)) || (device !== null && isDevice(device));
}

export function rpcDevice(headers: Headers): string | null {
  return new Bun.CookieMap(headers.get('cookie') ?? '').get(PHONE_DEVICE_COOKIE);
}

export function rpcSameOrigin(headers: Headers, port: number, phone: string | null = null): boolean {
  const origin = headers.get('origin');

  return origin === null || origin === `http://127.0.0.1:${port}` || (phone !== null && origin === phone);
}
