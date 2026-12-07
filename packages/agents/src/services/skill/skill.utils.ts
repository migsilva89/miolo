import { BOT_LEARNED_SKILLS_MAX } from '@miolo/contracts';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { skillDraft, skillLearnedFile } from '../../types/skill.types';
import { botToolKey } from '../bot/bot-tool.utils';
import { memoryBotScope, memoryCheapModel, memoryRedact, memorySpent, memoryUnsafe } from '../memory/memory.utils';
import { SKILL_LEARNED_FILE, SKILL_SHRINK_LIMIT, SKILL_WRITER_PROMPT } from './skill.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as SkillTypes from '../../types/skill.types';
import type { BotLearnedSkillList, BotSkillNote } from '@miolo/contracts';

function skillFolder(dir: string, slug: string): string {
  return join(dir, '.agents', 'skills', slug);
}

function skillPath(dir: string, slug: string): string {
  return join(skillFolder(dir, slug), 'SKILL.md');
}

export async function skillSave(path: string, text: string): Promise<void> {
  const draft = `${path}.${randomUUID()}.tmp`;

  await mkdir(dirname(path), { recursive: true });
  await writeFile(draft, text);
  await rename(draft, path);
}

export function skillRead(dir: string): SkillTypes.SkillLearnedFile {
  try {
    return skillLearnedFile.parse(JSON.parse(readFileSync(join(dir, SKILL_LEARNED_FILE), 'utf8')));
  } catch {
    return skillLearnedFile.parse({});
  }
}

export async function skillWrite(dir: string, file: SkillTypes.SkillLearnedFile): Promise<void> {
  await skillSave(join(dir, SKILL_LEARNED_FILE), `${JSON.stringify(file, null, 2)}\n`);
}

export function skillSlug(name: string): string {
  const slug = name.normalize('NFD').replace(/[̀-ͯ]/gu, '').toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-+|-+$/gu, '').slice(0, 64).replace(/-+$/u, '');

  return slug || 'learned-skill';
}

export function skillList(dir: string): BotLearnedSkillList {
  return {
    skills: skillRead(dir).skills.map((skill) => ({ ...skill, hasPrevious: existsSync(`${skillPath(dir, skill.slug)}.prev`) })),
    limit: BOT_LEARNED_SKILLS_MAX,
  };
}

function skillCurrent(dir: string, slug: string): SkillTypes.SkillText | null {
  try {
    const text = readFileSync(skillPath(dir, slug), 'utf8');
    const [, head = '', body = ''] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/u.exec(text) ?? [];
    const line = /^description:\s*(.*)$/mu.exec(head)?.[1]?.trim() ?? '';
    const description = line.startsWith('"') ? String(JSON.parse(line)) : line;

    return { description, instructions: body.trim() };
  } catch {
    return null;
  }
}

export async function skillPut(dir: string, slug: string, written: SkillTypes.SkillText): Promise<void> {
  const path = skillPath(dir, slug);

  if (existsSync(path)) {
    await skillSave(`${path}.prev`, readFileSync(path, 'utf8'));
  }

  await skillSave(path, `---\nname: ${slug}\ndescription: ${JSON.stringify(written.description)}\n---\n\n${written.instructions}\n`);
}

export async function skillUndo(dir: string, slug: string): Promise<void> {
  const path = skillPath(dir, slug);
  const previous = `${path}.prev`;

  if (!existsSync(previous)) {
    return;
  }

  await rename(previous, path);

  const file = skillRead(dir);
  const description = skillCurrent(dir, slug)?.description;

  await skillWrite(dir, {
    ...file,
    skills: file.skills.map((skill) => (skill.slug === slug && description ? { ...skill, description, updatedAt: Date.now() } : skill)),
    note: file.note?.slug === slug ? null : file.note,
  });
}

export async function skillDelete(dir: string, slug: string): Promise<void> {
  const file = skillRead(dir);

  if (!file.skills.some((skill) => skill.slug === slug)) {
    return;
  }

  await rm(skillFolder(dir, slug), { recursive: true, force: true });
  await skillWrite(dir, {
    ...file,
    skills: file.skills.filter((skill) => skill.slug !== slug),
    note: file.note?.slug === slug ? null : file.note,
  });
}

async function skillCompose(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  note: BotSkillNote,
  context: string,
  secrets: string[],
): Promise<string | null> {
  const model = await memoryCheapModel(deps, target);

  if (!model) {
    return 'The bot has no model to write the skill with.';
  }

  const current = note.action === 'update' ? skillCurrent(target.dir, note.slug) : null;

  const usageId = randomUUID();

  const reply = await deps.models.models.completeSimple(model, {
    systemPrompt: SKILL_WRITER_PROMPT,
    messages: [{
      role: 'user',
      content: [
        `<lesson name=${JSON.stringify(note.name)}>${note.lesson}</lesson>`,
        current ? `<skill_today>${JSON.stringify({ summary: current.description, body: current.instructions })}</skill_today>` : '',
        `<transcript>\n${context}\n</transcript>`,
      ].join('\n\n'),
      timestamp: Date.now(),
    }],
  });

  await memorySpent(memoryBotScope(target.dir), reply, 'skill', usageId);

  const text = reply.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
  const written = skillDraft.safeParse(text);

  if (!written.success) {
    return 'The skill could not be written; try again later.';
  }

  const unsafe = memoryUnsafe(`${written.data.summary}\n${written.data.body}`);

  if (unsafe) {
    return `The skill was not saved: ${unsafe}.`;
  }

  if (current && written.data.body.length < current.instructions.length * (1 - SKILL_SHRINK_LIMIT)) {
    return 'The new text would drop more than a quarter of the skill, so it was not saved.';
  }

  const safe = { description: memoryRedact(written.data.summary, secrets), instructions: memoryRedact(written.data.body, secrets) };

  await skillPut(target.dir, note.slug, safe);

  const file = skillRead(target.dir);
  const entry = { slug: note.slug, name: note.name, description: safe.description, updatedAt: Date.now() };

  await skillWrite(target.dir, {
    ...file,
    skills: [...file.skills.filter((skill) => skill.slug !== note.slug), entry],
  });

  return null;
}

export async function skillSettle(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, isShared: boolean): Promise<void> {
  const targets = isShared ? deps.all() : [target];

  await Promise.allSettled(targets.map(async (each) => deps.reconfigure(each)));
  skillChanged(deps, target);
}

function skillChanged(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget): void {
  deps.chatEvents.dispatchEvent(new Event(botToolKey(target)));
}

export async function skillRun(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, secrets: string[]): Promise<void> {
  const file = skillRead(target.dir);

  if (!file.note || (file.note.state !== 'pending' && file.note.state !== 'failed')) {
    return;
  }

  const note = file.note;
  await skillWrite(target.dir, { ...file, note: { ...note, state: 'writing', failure: null } });
  skillChanged(deps, target);

  const failure = await skillCompose(deps, target, note, file.context, secrets).catch(() => 'The skill could not be written; try again later.');
  const after = skillRead(target.dir);

  await skillWrite(target.dir, {
    ...after,
    context: failure ? after.context : '',
    note: { ...note, state: failure ? 'failed' : 'saved', failure },
  });

  if (!failure) {
    await deps.reconfigure(target).catch(() => undefined);
  }

  skillChanged(deps, target);
}

export async function skillProposed(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  idea: SkillTypes.SkillIdea,
  context: string,
  secrets: string[],
  conversationId: number,
): Promise<void> {
  const file = skillRead(target.dir);
  const busy = file.note?.state === 'pending' || file.note?.state === 'writing';
  const listed = idea.kind === 'improve' ? file.skills.find((skill) => skill.slug === idea.slug) : undefined;
  const slug = listed?.slug ?? skillSlug(idea.title);
  const isUpdate = file.skills.some((skill) => skill.slug === slug);

  if (busy || file.declined.includes(slug) || (!isUpdate && file.skills.length >= BOT_LEARNED_SKILLS_MAX)) {
    return;
  }

  const note: NonNullable<SkillTypes.SkillLearnedFile['note']> = {
    conversationId,
    id: randomUUID(),
    action: isUpdate ? 'update' : 'create',
    name: listed?.name ?? idea.title,
    slug,
    lesson: memoryRedact(idea.lesson, secrets),
    state: 'pending',
    failure: null,
  };

  await skillWrite(target.dir, {
    ...file,
    note,
    context,
  });
  deps.chatEvents.dispatchEvent(new Event(botToolKey(target)));

  if (target.skillLearning === 'auto') {
    await skillRun(deps, target, secrets);
  }
}
