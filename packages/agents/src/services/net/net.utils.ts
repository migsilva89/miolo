import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import type * as NetTypes from '../../types/net.types';

const netLocal = new BlockList();

[['127.0.0.0', 8], ['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['169.254.0.0', 16], ['100.64.0.0', 10], ['0.0.0.0', 8]]
  .forEach(([network = '', prefix = 0]) => netLocal.addSubnet(String(network), Number(prefix), 'ipv4'));

[['::1', 128], ['::', 128], ['fc00::', 7], ['fe80::', 10]].forEach(([network = '', prefix = 0]) => netLocal.addSubnet(String(network), Number(prefix), 'ipv6'));

const NET_LOCAL_NAMES = /(?:^|\.)(?:localhost|local|internal)$/u;

function netIsLocal(address: string): boolean {
  const family = isIP(address);

  return family === 0 || netLocal.check(address, family === 6 ? 'ipv6' : 'ipv4');
}

export async function netResolve(hostname: string): Promise<NetTypes.NetResolved> {
  const host = hostname.replace(/^\[|\]$/gu, '').toLowerCase();

  if (NET_LOCAL_NAMES.test(host)) {
    return { kind: 'local' };
  }

  const found = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((entry) => entry.address);

  if (found.length === 0) {
    return { kind: 'unknown', reason: `The name ${host} could not be found.` };
  }

  return found.some(netIsLocal) ? { kind: 'local' } : { kind: 'public', addresses: [...found].sort((left, right) => isIP(left) - isIP(right)) };
}

export async function netFetchPinned(address: URL, init: RequestInit & { signal: AbortSignal }, local: string): Promise<NetTypes.NetFetched> {
  const resolved = await netResolve(address.hostname);

  if (resolved.kind !== 'public') {
    return { kind: 'refused', reason: resolved.kind === 'local' ? local : resolved.reason };
  }

  const netTry = async (addresses: string[], failure: string): Promise<NetTypes.NetFetched> => {
    const next = addresses.at(0);

    if (next === undefined) {
      return { kind: 'refused', reason: failure };
    }

    const pinned = new URL(address);

    pinned.hostname = isIP(next) === 6 ? `[${next}]` : next;

    try {
      const response = await fetch(pinned, {
        ...init,
        headers: { ...Object.fromEntries(new Headers(init.headers)), Host: address.host },
        tls: { serverName: address.hostname.replace(/^\[|\]$/gu, '') },
      });

      return { kind: 'response', response };
    } catch (error) {
      init.signal.throwIfAborted();

      return netTry(addresses.slice(1), error instanceof Error ? error.message : 'The site could not be reached.');
    }
  };

  return netTry(resolved.addresses, 'The site could not be reached.');
}
