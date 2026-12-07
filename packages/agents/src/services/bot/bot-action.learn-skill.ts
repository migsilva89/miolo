import { match } from 'ts-pattern';
import { skillDelete, skillRead, skillRun, skillUndo, skillWrite } from '../skill/skill.utils';
import { botToolKey } from './bot-tool.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotLearnSkillInput } from '@miolo/contracts';

export async function botActionLearnSkill(deps: BotTypes.BotServiceDeps, { action, slug, ...params }: BotLearnSkillInput): Promise<void> {
  const target = botTarget(deps, params);
  const file = skillRead(target.dir);
  const chosen = slug ?? file.note?.slug ?? null;

  const botSkillChange = async (isUndo: boolean) => {
    if (!chosen) {
      return;
    }

    await (isUndo ? skillUndo(target.dir, chosen) : skillDelete(target.dir, chosen));
    await deps.reconfigure(target);
  };

  await match(action)
    .with('save', async () => skillRun(deps, target, []))
    .with('dismiss', async () => skillWrite(target.dir, {
      ...file,
      note: null,
      context: '',
      declined: file.note ? [...new Set([...file.declined, file.note.slug])] : file.declined,
    }))
    .with('close', async () => skillWrite(target.dir, { ...file, note: null }))
    .with('undo', async () => botSkillChange(true))
    .with('delete', async () => botSkillChange(false))
    .exhaustive();
  deps.chatEvents.dispatchEvent(new Event(botToolKey(target)));
}
