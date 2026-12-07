import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { SKILL_MIOLO_MARK } from '../skill/skill.constants';
import { skillPut, skillRead, skillSave, skillSettle, skillSlug, skillWrite } from '../skill/skill.utils';
import { botQuerySkillCatalog } from './bot-query.skill-catalog';
import { botResourcesSkillFolders } from './bot-resources.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotSkillSaveInput, BotSkillSaveResult } from '@miolo/contracts';

export async function botActionSkillSave(
  deps: BotTypes.BotServiceDeps,
  { path, name, description, instructions, ...params }: BotSkillSaveInput,
): Promise<BotSkillSaveResult> {
  const target = botTarget(deps, params);
  const catalog = botQuerySkillCatalog(deps, params);

  const botActionSkillText = (current: string, skillName: string) => {
    const head = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(current)?.[1] ?? `name: ${skillName}`;
    const lines = head.split(/\r?\n/u);
    const start = lines.findIndex((line) => /^description\s*:/u.test(line));
    const end = start === -1 ? -1 : lines.findIndex((line, index) => index > start && !/^\s/u.test(line));
    const kept = start === -1 ? lines : [...lines.slice(0, start), ...(end === -1 ? [] : lines.slice(end))];

    return `---\n${[...kept, `description: ${JSON.stringify(description)}`].join('\n')}\n---\n\n${instructions}\n`;
  };

  if (path === null) {
    const slug = skillSlug(name);

    const [folder = ''] = botResourcesSkillFolders(target).computer;

    if (catalog.some((skill) => skill.name === slug) || existsSync(join(folder, slug))) {
      return { kind: 'refused', reason: `A skill named ${slug} exists already. Choose another name.` };
    }

    const file = join(folder, slug, 'SKILL.md');

    await skillSave(file, botActionSkillText('', slug));
    await skillSave(join(folder, slug, SKILL_MIOLO_MARK), `${JSON.stringify({ madeAt: Date.now() })}\n`);
    await skillSettle(deps, target, true);

    return { kind: 'saved', name: slug, path: file };
  }

  const found = catalog.find((skill) => skill.path === path);

  if (!found?.isEditable) {
    return { kind: 'refused', reason: 'This skill cannot be changed here.' };
  }

  if (found.source === 'learned') {
    const slug = basename(dirname(found.path));
    const file = skillRead(target.dir);
    const skills = file.skills.map((skill) => (skill.slug === slug ? { ...skill, description, updatedAt: Date.now() } : skill));

    await skillPut(target.dir, slug, { description, instructions });
    await skillWrite(target.dir, { ...file, skills });
  } else {
    await skillSave(found.path, botActionSkillText(readFileSync(found.path, 'utf8'), found.name));
  }

  await skillSettle(deps, target, found.source === 'computer');

  return { kind: 'saved', name: found.name, path: found.path };
}
