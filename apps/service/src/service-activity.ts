import { INSTANCE_REMOVALS_LOG } from '@miolo/core';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SERVICE_ACTIVITY_KEEP, SERVICE_ACTIVITY_LOG, SERVICE_ACTIVITY_TRIM_BYTES } from './service.constants';
import { serviceActivityLine, serviceRemovalLine } from './types/service.types';
import type { ServiceManage } from './types/service.types';
import type { z } from 'zod';

function serviceActivityRead<Line>(file: string, schema: z.ZodType<Line>): Line[] {
  if (!existsSync(file)) {
    return [];
  }

  return readFileSync(file, 'utf8').split('\n').flatMap((text) => {
    try {
      const parsed = schema.safeParse(JSON.parse(text));

      return parsed.success ? [parsed.data] : [];
    } catch {
      return [];
    }
  });
}

function serviceActivityBy(by: z.infer<typeof serviceRemovalLine>['by']): string {
  if (!by) {
    return 'unknown';
  }

  return by.by === 'bot' ? `bot ${by.instanceId}/${by.botId}` : `the ${by.screen} screen${by.tailscaleUser ? ` (${by.tailscaleUser})` : ''}`;
}

export function serviceActivity(dataDir: string): Pick<ServiceManage, 'log' | 'activity'> {
  const file = join(dataDir, ...SERVICE_ACTIVITY_LOG);
  const removals = join(dataDir, ...INSTANCE_REMOVALS_LOG);

  return {
    log: (line) => {
      try {
        mkdirSync(dirname(file), { recursive: true });
        appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...line })}\n`);

        if (statSync(file).size > SERVICE_ACTIVITY_TRIM_BYTES) {
          writeFileSync(file, `${readFileSync(file, 'utf8').trimEnd().split('\n').slice(-SERVICE_ACTIVITY_KEEP / 2).join('\n')}\n`);
        }
      } catch (error) {
        console.error('activity log:', error);
      }
    },
    activity: ({ limit, botId }) => {
      const calls = serviceActivityRead(file, serviceActivityLine)
        .filter((line) => !botId || `${line.bot.instanceId}/${line.bot.botId}` === botId)
        .map((line) => ({ at: line.at, text: `${line.bot.name} (${line.bot.instanceId}/${line.bot.botId}) · ${line.tool} · ${line.summary || 'no details'} · ${line.outcome}` }));

      const removed = botId ? [] : serviceActivityRead(removals, serviceRemovalLine).map((line) => ({
        at: line.at,
        text: `${serviceActivityBy(line.by)} · ${line.action} the ${line.kind} "${line.label}" (${line.id})`,
      }));

      return [...calls, ...removed]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit)
        .map((line) => `${line.at} · ${line.text}`);
    },
  };
}
