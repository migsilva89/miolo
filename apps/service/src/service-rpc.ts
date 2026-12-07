import { INSTANCE_IMPORT_PATH, RPC_SOCKET_PATH } from '@miolo/contracts';
import { phoneHash, rpcAuthorized, rpcDevice, rpcRouter, rpcSameOrigin } from '@miolo/core';
import { RPCHandler } from '@orpc/server/fetch';
import { RPCHandler as RPCSocketHandler } from '@orpc/server/websocket';
import { serviceImport } from './service-import';
import { SERVICE_SOCKET_MAX_BYTES } from './service.constants';
import type { ServiceSocketData } from './types/service.types';
import type { RpcContext } from '@miolo/core';
import type { Server, ServerWebSocket, WebSocketHandler } from 'bun';

export function serviceRpc(services: Omit<RpcContext, 'reqHeaders'>) {
  const http = new RPCHandler(rpcRouter);
  const socket = new RPCSocketHandler(rpcRouter);
  const peers = new Set<ServerWebSocket<ServiceSocketData>>();

  const websocket: WebSocketHandler<ServiceSocketData> = {
    maxPayloadLength: SERVICE_SOCKET_MAX_BYTES,
    open: (peer) => {
      peers.add(peer);
    },
    message: (peer, message) => {
      void socket.message(peer, message, { context: { ...services, reqHeaders: peer.data.reqHeaders } });
    },
    close: (peer) => {
      peers.delete(peer);
      void socket.close(peer);
    },
  };

  const handle = async (request: Request, server: Server<ServiceSocketData>): Promise<Response | undefined> => {
    if (!rpcSameOrigin(request.headers, server.port ?? 0, services.phone.queries.origin())) {
      return new Response(null, { status: 403 });
    }

    const { pathname } = new URL(request.url);

    if (pathname === INSTANCE_IMPORT_PATH && request.method === 'POST') {
      return serviceImport(services, request);
    }

    if (pathname === RPC_SOCKET_PATH) {
      if (!rpcAuthorized(request.headers, services.token, services.phone.queries.isDevice)) {
        return new Response(null, { status: 401 });
      }

      const device = rpcDevice(request.headers);
      const data = { reqHeaders: request.headers, deviceHash: device ? phoneHash(device) : null };

      return server.upgrade(request, { data }) ? undefined : new Response(null, { status: 400 });
    }

    const result = await http.handle(request, { prefix: '/rpc', context: { ...services, reqHeaders: request.headers } });

    return result.matched ? result.response : new Response(null, { status: 404 });
  };

  const closeDevice = (keyHash: string) => {
    for (const peer of peers) {
      if (peer.data.deviceHash === keyHash) {
        peer.close();
      }
    }
  };

  return { websocket, handle, closeDevice };
}
