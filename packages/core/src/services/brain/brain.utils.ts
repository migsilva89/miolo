import { memoryBotScope, memoryRead } from '@miolo/agents';
import { BOT_NO_SPACE, brainTone } from '@miolo/contracts';
import { mkdir, readdir, readFile, realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { bookmarkRead } from '../bookmark/bookmark.utils';
import { instanceBotDir } from '../instance/instance.utils';
import { BRAIN_EXCERPT_LENGTH, BRAIN_FILE_MAX_BYTES, BRAIN_GROUP_MAX, BRAIN_LOOSE_GROUP, BRAIN_NOTES_GROUP, BRAIN_NOTES_TONE, BRAIN_SKIPPED_FOLDER, BRAIN_TEXT_FILE } from './brain.constants';
import type * as BrainTypes from '../../types/brain.types';
import type { InstanceRunning } from '../../types/instance.types';
import type { NoteBrainNote } from '../../types/note.types';
import type { BrainLink, BrainPoint } from '@miolo/contracts';

function brainExcerpt(body: string): string {
  const plain = body
    .replace(/^#.*$/gmu, '')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/gu, (_match, id: string, label?: string) => label ?? id.replace(/-/gu, ' '))
    .replace(/[*`_>]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();

  return plain.length > BRAIN_EXCERPT_LENGTH ? `${plain.slice(0, BRAIN_EXCERPT_LENGTH).trimEnd()}…` : plain;
}

function brainCardId(instanceId: string): string {
  return `card:${instanceId}`;
}

function brainBotId(instanceId: string, botId: string): string {
  return `bot:${instanceId}/${botId}`;
}

async function brainBotKept(botDir: string, instanceId: string, botId: string, group: string): Promise<BrainTypes.BrainKept> {
  const points: BrainPoint[] = [];
  const texts = new Map<string, string>();

  const brainRead = async (kind: 'note' | 'file', root: string, name: string) => ({
    kind,
    name,
    text: await brainReadText(join(root, name)).catch(() => ''),
  });

  const notes = brainNotesDir(botDir);
  const files = brainFilesDir(botDir);

  const read = await Promise.all([
    ...(await brainList(notes)).filter((candidate) => candidate.endsWith('.md')).map(async (name) => brainRead('note', notes, name)),
    ...(await brainList(files)).filter((candidate) => BRAIN_TEXT_FILE.test(candidate)).map(async (name) => brainRead('file', files, name)),
  ]);

  for (const { kind, name, text } of read) {
    const id = `${kind}:${instanceId}/${botId}/${name}`;
    const heading = kind === 'note' ? /^#\s+(.+)$/mu.exec(text)?.[1] : undefined;

    points.push({
      id,
      kind,
      label: heading ?? name,
      source: instanceId,
      excerpt: brainExcerpt(text),
      group,
      tone: null,
    });
    texts.set(id, text);
  }

  for (const memory of memoryRead(memoryBotScope(botDir)).memories) {
    const id = `note:${instanceId}/${botId}/memory/${memory.id}`;

    points.push({
      id,
      kind: 'note',
      label: memory.text.slice(0, 60),
      source: instanceId,
      excerpt: brainExcerpt(memory.text),
      group,
      tone: null,
    });
    texts.set(id, memory.text);
  }

  return { points, texts };
}

async function brainInstance({ module, context, bots }: InstanceRunning, routines: BrainTypes.BrainRoutines): Promise<BrainTypes.BrainRead> {
  const { instanceId, label } = context;
  const card = brainCardId(instanceId);
  const texts = new Map<string, string>();

  const isLoose = instanceId === BOT_NO_SPACE;
  const spaceGroup = isLoose ? BRAIN_LOOSE_GROUP : label;

  const points: BrainPoint[] = isLoose ? [] : [{
    id: card,
    kind: 'card',
    label,
    source: instanceId,
    excerpt: '',
    group: spaceGroup,
    tone: null,
  }];

  const links: BrainLink[] = [];

  const keptAll = await Promise.all(Object.entries(bots).map(async ([botId, bot]) => (
    brainBotKept(instanceBotDir(context.dataDir, botId), instanceId, botId, bot.name)
  )));

  for (const [index, [botId, bot]] of Object.entries(bots).entries()) {
    const id = brainBotId(instanceId, botId);

    points.push({
      id,
      kind: 'bot',
      label: bot.name,
      source: instanceId,
      excerpt: brainExcerpt(bot.instructions),
      group: bot.name,
      tone: null,
    });
    links.push(...[...(isLoose ? [] : [card]), ...bot.spaces.map(brainCardId)].map((source) => ({ source, target: id })));

    const kept = keptAll[index] ?? { points: [], texts: new Map<string, string>() };

    points.push(...kept.points);
    links.push(...kept.points.map((point) => ({ source: id, target: point.id })));
    kept.texts.forEach((text, key) => texts.set(key, text));
  }

  const botRoutines = await Promise.all(Object.keys(bots).map(async (botId) => ({
    botId,
    list: await routines({ instanceId, botId }).catch(() => []),
  })));

  for (const { botId, list } of botRoutines) {
    for (const routine of list) {
      const id = `routine:${instanceId}/${routine.id}`;

      points.push({
        id,
        kind: 'routine',
        label: routine.name,
        source: instanceId,
        excerpt: brainExcerpt(routine.prompt),
        group: spaceGroup,
        tone: null,
      });
      texts.set(id, routine.prompt);
      links.push({ source: brainBotId(instanceId, botId), target: id });
    }
  }

  const notes = await Promise.resolve(module.notes?.(context) ?? []).catch(() => []);
  const brainMemoryId = (id: string) => `memory:${instanceId}/${id}`;
  const known = new Set(notes.map((note) => note.id));

  for (const note of notes) {
    const id = brainMemoryId(note.id);

    points.push({
      id,
      kind: 'memory',
      label: note.title,
      source: instanceId,
      excerpt: brainExcerpt(note.body),
      group: note.group?.trim().slice(0, BRAIN_GROUP_MAX) ? note.group.trim().slice(0, BRAIN_GROUP_MAX) : spaceGroup,
      tone: brainTone.safeParse(note.tone).data ?? null,
    });
    texts.set(id, note.body);
    links.push(...note.links.filter((target) => target !== note.id && known.has(target)).map((target) => ({ source: id, target: brainMemoryId(target) })));
  }

  for (const item of bookmarkRead({ dir: context.dataDir })) {
    const id = `bookmark:${instanceId}/${item.id}`;
    const where = isLoose ? 'the home browser' : label;

    points.push({
      id,
      kind: 'bookmark',
      label: item.title,
      source: instanceId,
      excerpt: `${item.address} · bookmark of ${where}`,
      group: spaceGroup,
      tone: null,
    });
    texts.set(id, `${item.title}\n${item.address}\nA bookmark of ${where}, opened in that space's browser.`);
    links.push({ source: isLoose ? id : card, target: id });
  }

  return { graph: { points, links }, texts };
}

function brainOwnerNotes(notes: NoteBrainNote[]): BrainTypes.BrainRead {
  const points: BrainPoint[] = notes.map((note) => ({
    id: `owner-note:${note.id}`,
    kind: 'note',
    label: note.title,
    source: BOT_NO_SPACE,
    excerpt: brainExcerpt(note.body),
    group: BRAIN_NOTES_GROUP,
    tone: BRAIN_NOTES_TONE,
  }));

  return {
    graph: { points, links: [] },
    texts: new Map(notes.map((note) => [`owner-note:${note.id}`, `${note.body}\n\nA note the owner wrote in Notes.`])),
  };
}

export async function brainCollect(running: InstanceRunning[], routines: BrainTypes.BrainRoutines, notes: NoteBrainNote[]): Promise<BrainTypes.BrainRead> {
  const read = [...await Promise.all(running.map(async (instance) => brainInstance(instance, routines))), brainOwnerNotes(notes)];
  const seen = new Set<string>();

  const points = read.flatMap(({ graph }) => graph.points).filter((point) => {
    const isNew = !seen.has(point.id);

    seen.add(point.id);

    return isNew;
  });

  return {
    graph: { points, links: read.flatMap(({ graph }) => graph.links).filter((link) => seen.has(link.source) && seen.has(link.target)) },
    texts: new Map(read.flatMap(({ texts }) => [...texts])),
  };
}

function brainNotesDir(botDir: string): string {
  return join(botDir, 'notes');
}

export function brainFilesDir(botDir: string): string {
  return join(botDir, 'files');
}

function brainInside(root: string, path: string): boolean {
  const rel = relative(root, path);

  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

export async function brainSafePath(root: string, path: string): Promise<string | null> {
  const target = resolve(root, path);

  await mkdir(root, { recursive: true });

  const realRoot = await realpath(root);
  const parent = await realpath(dirname(target)).catch(() => null);
  const real = await realpath(target).catch(() => null);

  if (isAbsolute(path) || !brainInside(root, target) || (parent && !brainInside(realRoot, parent)) || (real && !brainInside(realRoot, real))) {
    return null;
  }

  return target;
}

export async function brainList(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter((path) => !BRAIN_SKIPPED_FOLDER.test(path))
    .sort((left, right) => left.localeCompare(right));
}

export async function brainReadText(path: string): Promise<string> {
  const info = await stat(path);

  if (info.size > BRAIN_FILE_MAX_BYTES) {
    return `(${info.size} bytes, too large to show)`;
  }

  return readFile(path, 'utf8');
}
