import { instanceActionBotSettings } from './instance-action.bot-settings';
import { instanceBotFind, instanceBotsOf, instanceNoSpace } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionMcpShare(
  deps: InstanceTypes.InstanceServiceDeps,
  params: InstanceTypes.InstanceMcpShareParams,
): InstanceTypes.InstanceBotParams[] {
  const { instanceId, botId, name, isForAll, before } = params;

  const others = [...deps.state.running, instanceNoSpace(deps)].flatMap((running) => instanceBotsOf(running).map((bot) => ({
    instanceId: running.context.instanceId,
    botId: bot.id,
  }))).filter((target) => target.instanceId !== instanceId || target.botId !== botId);

  return others.filter((target) => {
    const { values } = instanceBotFind(deps, target).bot;

    if (!values.inherit.includes('mcp')) {
      return false;
    }

    if (isForAll && values.sharedMcp !== null && !values.sharedMcp.includes(name)) {
      instanceActionBotSettings(deps, { ...target, values: { ...values, sharedMcp: [...values.sharedMcp, name] } });
      return true;
    }

    if (!isForAll && values.sharedMcp === null) {
      instanceActionBotSettings(deps, { ...target, values: { ...values, sharedMcp: before } });
      return true;
    }

    return false;
  });
}
