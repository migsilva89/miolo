import { appendFileSync, mkdirSync } from 'node:fs';
import { freemem, loadavg } from 'node:os';
import { dirname, join } from 'node:path';
import { SERVICE_REVIVE_LOG, SERVICE_REVIVE_MAX, SERVICE_REVIVE_MS, SERVICE_REVIVE_WINDOW_MS } from './service.constants';
import type { ServiceReviveParams } from './types/service.types';

export function serviceRevive({ dataDir, reload }: ServiceReviveParams): (id: string, reason: string) => void {
  const file = join(dataDir, ...SERVICE_REVIVE_LOG);
  const tries = new Map<string, number[]>();

  const write = (line: Record<string, string | number | boolean | null>) => {
    try {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...line })}\n`);
    } catch (error) {
      console.error('module log:', error);
    }
  };

  return (id, reason) => {
    console.log(`module "${id}": ${reason}`);

    const now = Date.now();
    const recent = (tries.get(id) ?? []).filter((at) => now - at < SERVICE_REVIVE_WINDOW_MS);
    const isGivingUp = recent.length >= SERVICE_REVIVE_MAX;

    write({
      module: id,
      stopped: reason,
      freeMemoryMb: Math.round(freemem() / 1024 / 1024),
      load: Number(loadavg()[0]?.toFixed(1) ?? 0),
      next: isGivingUp ? `not started again: it stopped ${recent.length} times in ${SERVICE_REVIVE_WINDOW_MS / 60_000} minutes` : 'start again',
    });

    if (isGivingUp) {
      return;
    }

    tries.set(id, [...recent, now]);
    setTimeout(() => {
      void reload(id).catch(String).then((error) => write({
        module: id,
        started: error === null,
        error,
      }));
    }, SERVICE_REVIVE_MS);
  };
}
