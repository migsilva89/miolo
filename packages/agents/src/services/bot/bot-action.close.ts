import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import type * as BotTypes from '../../types/bot.types';

export async function botActionClose(deps: BotTypes.BotServiceDeps, { instanceId, botId }: BotTypes.BotCloseParams): Promise<void> {
  const keys = [...deps.open.keys()].filter((key) => (botId ? key === `${instanceId}/${botId}` : key.startsWith(`${instanceId}/`)));

  await Promise.all(keys.map(async (key) => {
    const opening = deps.open.get(key);

    deps.open.delete(key);

    const open = await opening?.catch(() => undefined);

    await open?.stopWatching();
    await open?.harness.close(BACKGROUND_CONTEXT);
    await open?.proxy.actions.stop();
    await deps.mcp.actions.close({ instanceId, botId: key.slice(instanceId.length + 1) });
  }));
}
