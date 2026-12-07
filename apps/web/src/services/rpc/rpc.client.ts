import { RPC_SOCKET_PATH } from '@miolo/contracts';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/websocket';
import { rpcLineStart, rpcSocketOpen } from './rpc.utils';
import type { contract } from '@miolo/contracts';
import type { ContractRouterClient } from '@orpc/contract';

export const rpc: ContractRouterClient<typeof contract> = createORPCClient(new RPCLink({
  connect: () => rpcSocketOpen(`${location.origin.replace(/^http/u, 'ws')}${RPC_SOCKET_PATH}`),
  connectOnInit: true,
  reconnect: { enabled: true, onClose: { enabled: true } },
}));

rpcLineStart(async (signal) => rpc.system.ping(undefined, { signal }));
