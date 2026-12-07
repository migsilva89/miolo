import { DOCK_PATH, NOTE_QUICK_PATH } from '@miolo/contracts';
import { LOCK_TOKEN_COOKIE, makePhoneService, PHONE_DEVICE_COOKIE, PHONE_DEVICE_DAYS, rpcAuthorized } from '@miolo/core';
import type { RpcContext } from '@miolo/core';

export function servicePhonePair(phone: RpcContext['phone']): (request: Request) => Response {
  return (request) => {
    const code = new URL(request.url).searchParams.get('code') ?? '';
    const key = phone.actions.redeem({ code, userAgent: request.headers.get('user-agent') });

    if (!key) {
      return new Response('This code has expired or was already used. Make a new one in Settings → Phone on your computer.', {
        status: 401,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }

    const cookie = new Bun.Cookie(PHONE_DEVICE_COOKIE, key, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: PHONE_DEVICE_DAYS * 24 * 60 * 60,
    });

    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': cookie.serialize() } });
  };
}

export function servicePhone(dataDir: string) {
  const hooks = {
    port: () => 0,
    removed: (keyHash: string) => {
      console.log(`phone ${keyHash.slice(0, 8)} removed before the service was ready`);
    },
  };

  const phone = makePhoneService({
    dataDir,
    port: () => hooks.port(),
    onRemoved: (keyHash) => hooks.removed(keyHash),
  });

  return { phone, hooks };
}

const SERVICE_OPEN_NEXT = new Set(['/', DOCK_PATH, NOTE_QUICK_PATH]);

export function servicePhoneOpen(token: string, port: () => number): (request: Request) => Response {
  return (request) => {
    const { searchParams } = new URL(request.url);
    const given = searchParams.get('token');
    const next = searchParams.get('next') ?? '/';
    const isLocal = request.headers.get('host') === `127.0.0.1:${port()}` && !request.headers.has('x-forwarded-for');

    if (!SERVICE_OPEN_NEXT.has(next)) {
      return new Response(null, { status: 400 });
    }

    if (!isLocal || !rpcAuthorized(new Headers({ authorization: `Bearer ${given ?? ''}` }), token)) {
      return new Response(null, { status: 401 });
    }

    const cookie = new Bun.Cookie(LOCK_TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
    });

    return new Response(null, { status: 303, headers: { location: next, 'set-cookie': cookie.serialize() } });
  };
}
