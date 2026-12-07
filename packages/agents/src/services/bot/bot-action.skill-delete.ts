import { rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { skillDelete, skillSettle } from '../skill/skill.utils';
import { botQuerySkillCatalog } from './bot-query.skill-catalog';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotSkillDeleteInput } from '@miolo/contracts';

export async function botActionSkillDelete(deps: BotTypes.BotServiceDeps, { path, ...params }: BotSkillDeleteInput): Promise<void> {
  const target = botTarget(deps, params);
  const found = botQuerySkillCatalog(deps, params).find((skill) => skill.path === path);

  if (!found?.isEditable) {
    return;
  }

  await (found.source === 'learned' ? skillDelete(target.dir, basename(dirname(found.path))) : rm(dirname(found.path), { recursive: true, force: true }));

  await skillSettle(deps, target, found.source === 'computer');
}
