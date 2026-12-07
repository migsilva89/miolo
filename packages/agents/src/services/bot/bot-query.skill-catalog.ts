import { skillRead } from '../skill/skill.utils';
import { botResourcesSkillEntries } from './bot-resources.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotSkillEntry } from '@miolo/contracts';

export function botQuerySkillCatalog(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): BotSkillEntry[] {
  const target = botTarget(deps, params);

  return botResourcesSkillEntries(target, new Set(skillRead(target.dir).skills.map((skill) => skill.slug)));
}
