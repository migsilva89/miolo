import { join } from 'node:path';
import { configSchema } from '../../types/config.types';
import type * as ConfigTypes from '../../types/config.types';
import type { z } from 'zod';

export function configFile(dataDir: string): string {
  return join(dataDir, 'miolo.json');
}

export function configBotsSplit(saved: ConfigTypes.ConfigSavedBots, schema: z.ZodType) {
  const read = Object.entries(saved).map(([botId, bot]) => ({ botId, bot, whole: schema.safeParse(bot) }));

  return {
    bots: Object.fromEntries(read.flatMap(({ botId, bot, whole }) => (whole.success ? [[botId, bot]] : []))),
    unreadBots: Object.fromEntries(read.flatMap(({ botId, bot, whole }) => (whole.success ? [] : [[botId, {
      saved: bot,
      reason: whole.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    }]]))),
  };
}

export function configBotsStored<Bot>(bots: Record<string, Bot>, unread: ConfigTypes.ConfigUnreadBots) {
  return { ...Object.fromEntries(Object.entries(unread).map(([botId, { saved }]) => [botId, saved])), ...bots };
}

export function configFirst(): ConfigTypes.Config {
  return configSchema.parse({ instances: [] });
}
