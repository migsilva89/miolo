import { RPC_DEAD_CODE, RPC_LINE, RPC_OFFLINE_AFTER_MS, RPC_PING_EVERY_MS, RPC_PING_MISSES, RPC_PING_WAIT_MS } from './rpc.constants';
import type * as RpcTypes from '../../types/rpc.types';

function rpcLineSet(state: RpcTypes.RpcLineState) {
  if (RPC_LINE.state === state) {
    return;
  }

  RPC_LINE.state = state;
  RPC_LINE.listeners.forEach((listener) => listener());
}

function rpcLineFailing() {
  RPC_LINE.failedSince ??= Date.now();
  rpcLineSet(Date.now() - RPC_LINE.failedSince >= RPC_OFFLINE_AFTER_MS ? 'offline' : 'reconnecting');
}

export function rpcSocketOpen(url: string): RpcTypes.RpcSocket {
  const real = new WebSocket(url);
  const target = new EventTarget();
  const status = { isDropped: false };

  real.addEventListener('open', () => {
    RPC_LINE.failedSince = null;
    rpcLineSet('connected');
    target.dispatchEvent(new Event('open'));
  });
  real.addEventListener('message', (event) => {
    RPC_LINE.heardAt = Date.now();
    target.dispatchEvent(new MessageEvent('message', { data: event.data }));
  });
  real.addEventListener('close', (event) => {
    if (status.isDropped) {
      return;
    }

    status.isDropped = true;
    rpcLineFailing();
    target.dispatchEvent(new CloseEvent('close', { code: event.code, reason: event.reason }));
  });

  const socket: RpcTypes.RpcSocket = {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    send: (data) => real.send(data),
    get readyState() {
      return status.isDropped ? WebSocket.CLOSED : real.readyState;
    },
    drop: () => {
      if (status.isDropped) {
        return;
      }

      status.isDropped = true;
      real.close();
      target.dispatchEvent(new CloseEvent('close', { code: RPC_DEAD_CODE, reason: 'no answer' }));
    },
  };

  RPC_LINE.socket = socket;

  return socket;
}

async function rpcLineProbe(ping: RpcTypes.RpcLinePing, isWake: boolean) {
  if (RPC_LINE.socket?.readyState !== WebSocket.OPEN) {
    rpcLineFailing();

    return;
  }

  const sentAt = Date.now();
  const isAnswered = await ping(AbortSignal.timeout(RPC_PING_WAIT_MS)).then(() => true, () => RPC_LINE.heardAt > sentAt);

  if (isAnswered) {
    RPC_LINE.failedSince = null;
    RPC_LINE.missed = 0;
    rpcLineSet('connected');

    return;
  }

  RPC_LINE.missed += 1;

  if (!isWake && RPC_LINE.missed < RPC_PING_MISSES) {
    return;
  }

  RPC_LINE.missed = 0;
  rpcLineFailing();
  RPC_LINE.socket.drop();
}

function rpcLineProbeStart(isWake: boolean) {
  const { ping } = RPC_LINE;

  if (!ping || document.visibilityState !== 'visible') {
    return;
  }

  RPC_LINE.checking ??= rpcLineProbe(ping, isWake).finally(() => {
    RPC_LINE.checking = null;
  });
}

export function rpcLineCheck() {
  rpcLineProbeStart(true);
}

export function rpcDropped(error: Error): boolean {
  return error.message.startsWith('WebSocket closed');
}

export async function rpcLineBack(): Promise<void> {
  if (RPC_LINE.state === 'connected') {
    return;
  }

  await new Promise<void>((resolve) => {
    const rpcBack = () => {
      if (RPC_LINE.state !== 'connected') {
        return;
      }

      RPC_LINE.listeners.delete(rpcBack);
      resolve();
    };

    RPC_LINE.listeners.add(rpcBack);
  });
}

export function rpcLineState(): RpcTypes.RpcLineState {
  return RPC_LINE.state;
}

export function rpcLineWatch(listener: RpcTypes.RpcLineListener) {
  RPC_LINE.listeners.add(listener);

  return () => {
    RPC_LINE.listeners.delete(listener);
  };
}

export function rpcLineStart(ping: RpcTypes.RpcLinePing) {
  RPC_LINE.ping = ping;
  setInterval(() => rpcLineProbeStart(false), RPC_PING_EVERY_MS);
  document.addEventListener('visibilitychange', rpcLineCheck);
  window.addEventListener('pageshow', rpcLineCheck);
  window.addEventListener('online', rpcLineCheck);
}
