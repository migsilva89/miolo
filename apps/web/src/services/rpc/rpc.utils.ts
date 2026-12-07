import { RPC_DEAD_CODE, RPC_LINE, RPC_OFFLINE_AFTER_MS, RPC_PING_EVERY_MS, RPC_PING_WAIT_MS } from './rpc.constants';
import type * as RpcTypes from '../../types/rpc.types';

function rpcLineSet(state: RpcTypes.RpcLineState) {
  if (RPC_LINE.state === state) {
    return;
  }

  RPC_LINE.state = state;
  RPC_LINE.listeners.forEach((listener) => listener());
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
  real.addEventListener('message', (event) => target.dispatchEvent(new MessageEvent('message', { data: event.data })));
  real.addEventListener('close', (event) => {
    if (status.isDropped) {
      return;
    }

    status.isDropped = true;
    rpcLineSet('reconnecting');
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

async function rpcLineProbe(ping: RpcTypes.RpcLinePing) {
  const isAnswered = await ping(AbortSignal.timeout(RPC_PING_WAIT_MS)).then(() => true, () => false);

  if (isAnswered) {
    RPC_LINE.failedSince = null;
    rpcLineSet('connected');

    return;
  }

  RPC_LINE.failedSince ??= Date.now();
  rpcLineSet(Date.now() - RPC_LINE.failedSince >= RPC_OFFLINE_AFTER_MS ? 'offline' : 'reconnecting');
  RPC_LINE.socket?.drop();
}

export function rpcLineCheck() {
  const { ping } = RPC_LINE;

  if (!ping || document.visibilityState !== 'visible') {
    return;
  }

  RPC_LINE.checking ??= rpcLineProbe(ping).finally(() => {
    RPC_LINE.checking = null;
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
  setInterval(rpcLineCheck, RPC_PING_EVERY_MS);
  document.addEventListener('visibilitychange', rpcLineCheck);
  window.addEventListener('pageshow', rpcLineCheck);
  window.addEventListener('online', rpcLineCheck);
}
