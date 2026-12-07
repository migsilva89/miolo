import type { RpcLine } from '../../types/rpc.types';

export const RPC_PING_EVERY_MS = 10_000;

export const RPC_PING_WAIT_MS = 4000;

export const RPC_OFFLINE_AFTER_MS = 15_000;

export const RPC_DEAD_CODE = 4000;

export const RPC_LINE: RpcLine = {
  socket: null,
  state: 'reconnecting',
  failedSince: null,
  checking: null,
  listeners: new Set(),
  ping: null,
};
