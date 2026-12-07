import { useSyncExternalStore } from 'react';
import { rpcLineState, rpcLineWatch } from '../services/rpc/rpc.utils';

export function useRpcLine() {
  return useSyncExternalStore(rpcLineWatch, rpcLineState);
}
