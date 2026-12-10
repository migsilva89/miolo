export type RpcLineState = 'connected' | 'reconnecting' | 'offline';

export interface RpcSocket {
  addEventListener: WebSocket['addEventListener'];
  removeEventListener: WebSocket['removeEventListener'];
  send: WebSocket['send'];
  readonly readyState: number;
  drop: () => void;
}

export type RpcLineListener = () => void;

export interface RpcLine {
  socket: RpcSocket | null;
  state: RpcLineState;
  failedSince: number | null;
  heardAt: number;
  missed: number;
  checking: Promise<void> | null;
  listeners: Set<RpcLineListener>;
  ping: RpcLinePing | null;
}

export type RpcLinePing = (signal: AbortSignal) => Promise<void>;
