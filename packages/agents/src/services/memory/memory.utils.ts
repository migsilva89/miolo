import { BOT_NO_SPACE, MEMORY_PER_BOT, MEMORY_SPACE_LIMIT, MEMORY_TEXT_LIMIT } from '@miolo/contracts';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { memoryFile, memoryUsage } from '../../types/memory.types';
import { MEMORY_FILE, MEMORY_LOG_LIMIT, MEMORY_PROMPT_BYTES, MEMORY_RECAP_MODELS, MEMORY_SEARCH_LIMIT, MEMORY_SPACE_FILE, MEMORY_UNSAFE } from './memory.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as MemoryTypes from '../../types/memory.types';
import type { AssistantMessage } from '@earendil-works/pi-ai';
import type { MemoryChange, MemoryItem } from '@miolo/contracts';

export function memoryBotScope(dir: string): MemoryTypes.MemoryScope {
  return {
    kind: 'bot',
    path: join(dir, MEMORY_FILE),
    limit: MEMORY_PER_BOT,
  };
}

export function memorySpaceScopeOf(spaceDir: string): MemoryTypes.MemoryScope {
  return {
    kind: 'space',
    path: join(spaceDir, MEMORY_SPACE_FILE),
    limit: MEMORY_SPACE_LIMIT,
  };
}

export function memorySpaceScope(target: BotTypes.BotTargetParams & { dir: string }): MemoryTypes.MemoryScope | null {
  return target.instanceId === BOT_NO_SPACE ? null : memorySpaceScopeOf(dirname(dirname(target.dir)));
}

function memoryNotes(dir: string): MemoryItem[] {
  const notes = join(dir, 'notes');

  if (!existsSync(notes)) {
    return [];
  }

  return readdirSync(notes)
    .filter((name) => name.endsWith('.md'))
    .map((name) => readFileSync(join(notes, name), 'utf8').replace(/^#\s*/u, '').replace(/\n+/gu, ' ').trim())
    .filter((text) => text.length > 0 && text.length <= MEMORY_TEXT_LIMIT)
    .map((text) => ({
      id: randomUUID(),
      text,
      origin: 'manual',
      always: false,
      isOwners: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }));
}

export function memoryRead(scope: MemoryTypes.MemoryScope): MemoryTypes.MemoryFile {
  if (!existsSync(scope.path)) {
    const imported = memoryFile.parse({ memories: scope.kind === 'bot' ? memoryNotes(dirname(scope.path)) : [] });

    if (imported.memories.length > 0) {
      writeFileSync(scope.path, `${JSON.stringify(imported, null, 2)}\n`);
    }

    return imported;
  }

  try {
    return memoryFile.parse(JSON.parse(readFileSync(scope.path, 'utf8')));
  } catch {
    return memoryFile.parse({});
  }
}

const memoryQueue = new Map<string, Promise<MemoryTypes.MemoryFile>>();

async function memoryWrite(scope: MemoryTypes.MemoryScope, file: MemoryTypes.MemoryFile): Promise<void> {
  const draft = `${scope.path}.${randomUUID()}.tmp`;

  await mkdir(dirname(scope.path), { recursive: true });
  await writeFile(draft, `${JSON.stringify(file, null, 2)}\n`);
  await rename(draft, scope.path);
}

export async function memoryUpdate(
  scope: MemoryTypes.MemoryScope,
  change: (file: MemoryTypes.MemoryFile) => MemoryTypes.MemoryFile,
): Promise<MemoryTypes.MemoryFile> {
  const previous = memoryQueue.get(scope.path);

  const next = (async () => {
    await previous?.catch(() => undefined);

    const updated = change(memoryRead(scope));

    await memoryWrite(scope, updated);

    return updated;
  })();

  memoryQueue.set(scope.path, next);

  try {
    return await next;
  } finally {
    if (memoryQueue.get(scope.path) === next) {
      memoryQueue.delete(scope.path);
    }
  }
}

function memoryPlain(text: string): string {
  return text.toLowerCase().replace(/[\s"'“”‘’.,;:!?-]+/gu, ' ').trim();
}

function memorySame(left: string, right: string): boolean {
  return memoryPlain(left) === memoryPlain(right);
}

function memoryRank(memory: MemoryItem): number {
  if (memory.always) {
    return 0;
  }

  return memory.origin === 'manual' ? 1 : 2;
}

function memoryOne(memories: MemoryItem[], op: MemoryTypes.MemoryOp, actor: MemoryTypes.MemoryActor, limit: number) {
  const now = Date.now();

  const unsafe = actor !== 'owner' && (op.type === 'add' || op.type === 'update') ? memoryUnsafe(op.text) : null;

  if (unsafe) {
    return { memories, change: null, refused: `Not saved: ${unsafe}.` };
  }

  if (op.type === 'add') {
    const twin = memories.find((memory) => memorySame(memory.text, op.text));

    if (twin) {
      return { memories, change: null, refused: null };
    }

    if (memories.length >= limit) {
      return { memories, change: null, refused: `The memory is full (${limit}); merge or forget one first.` };
    }

    const added: MemoryItem = {
      id: randomUUID(),
      text: op.text,
      origin: actor === 'owner' ? 'manual' : 'learned',
      always: op.always ?? false,
      isOwners: actor === 'owner',
      createdAt: now,
      updatedAt: now,
    };

    return { memories: [...memories, added], change: { action: 'saved' as const, text: op.text, previousText: null }, refused: null };
  }

  const found = memories.find((memory) => memory.id === op.memoryId);

  if (!found) {
    return { memories, change: null, refused: `No memory has the id ${op.memoryId}.` };
  }

  if (actor !== 'owner' && (found.isOwners || (actor === 'review' && found.origin === 'manual'))) {
    return { memories, change: null, refused: `The owner keeps "${found.text}"; only they can change it.` };
  }

  if (op.type === 'forget') {
    return { memories: memories.filter((memory) => memory.id !== found.id), change: { action: 'forgotten' as const, text: found.text, previousText: null }, refused: null };
  }

  const changed: MemoryItem = op.type === 'giveBack' ? { ...found, isOwners: false, updatedAt: now } : {
    ...found,
    text: op.text,
    always: op.always ?? found.always,
    isOwners: actor === 'owner' ? true : found.isOwners,
    updatedAt: Math.max(now, found.updatedAt + 1),
  };

  const change = op.type === 'giveBack' || found.text === changed.text ? null : { action: 'updated' as const, text: changed.text, previousText: found.text };

  return { memories: memories.map((memory) => (memory.id === found.id ? changed : memory)), change, refused: null };
}

export function memoryApply(memories: MemoryItem[], ops: MemoryTypes.MemoryOp[], actor: MemoryTypes.MemoryActor, limit: number): MemoryTypes.MemoryApplied {
  const order = {
    forget: 0,
    giveBack: 1,
    update: 2,
    add: 3,
  } as const;

  const sorted = [...ops].sort((left, right) => order[left.type] - order[right.type]);

  return sorted.reduce<MemoryTypes.MemoryApplied>((applied, op) => {
    const next = memoryOne(applied.memories, op, actor, limit);

    return {
      memories: next.memories,
      changes: next.change ? [...applied.changes, next.change] : applied.changes,
      refused: next.refused ? [...applied.refused, next.refused] : applied.refused,
    };
  }, {
    memories,
    changes: [],
    refused: [],
  });
}

export function memoryLogged(file: MemoryTypes.MemoryFile, afterEntryId: number, changes: MemoryChange[]): MemoryTypes.MemoryFile['log'] {
  return changes.length === 0 ? file.log : [...file.log, { afterEntryId, changes }].slice(-MEMORY_LOG_LIMIT);
}

export function memoryBlockOf(memories: MemoryItem[]): MemoryTypes.MemoryBlock {
  const ordered = [...memories].sort((left, right) => memoryRank(left) - memoryRank(right) || right.updatedAt - left.updatedAt);

  const shown = ordered.reduce<{ items: MemoryItem[]; bytes: number }>((block, memory) => {
    const size = Buffer.byteLength(memory.text) + memory.id.length + 8;

    return block.bytes + size > MEMORY_PROMPT_BYTES ? block : { items: [...block.items, memory], bytes: block.bytes + size };
  }, { items: [], bytes: 0 }).items;

  return { shown, hidden: memories.length - shown.length };
}

export function memorySearch(memories: MemoryItem[], query: string): MemoryItem[] {
  const words = query.toLowerCase().split(/\s+/u).filter((word) => word.length > 1).map((word) => (word.length >= 6 ? word.slice(0, -3) : word));

  return memories
    .map((memory) => ({ memory, score: words.filter((word) => memory.text.toLowerCase().includes(word)).length }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || right.memory.updatedAt - left.memory.updatedAt)
    .slice(0, MEMORY_SEARCH_LIMIT)
    .map(({ memory }) => memory);
}

export function memoryUsageRead(dir: string): MemoryTypes.MemoryUsageData {
  const { path } = memoryBotScope(dir);

  return memoryUsage.parse(existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
}

export async function memorySpent(
  scope: MemoryTypes.MemoryScope,
  reply: Pick<AssistantMessage, 'timestamp' | 'provider' | 'model' | 'usage'>,
  source: MemoryTypes.MemoryUsageData['usageEvents'][number]['source'],
  id: string,
): Promise<void> {
  const { timestamp: at, model, provider, usage } = reply;

  if (usage.totalTokens === 0 && usage.cost.total === 0) {
    return;
  }

  await memoryUpdate(scope, (file) => {
    if (at < (file.usageResetAt ?? 0) || file.usageEvents.some((event) => event.id === id)) {
      return file;
    }

    const learning = file.learning ?? { reviews: 0, tokens: 0, cost: 0, since: at };
    const learns = source === 'memory' || source === 'skill';
    const cutoff = new Date(at);

    cutoff.setDate(cutoff.getDate() - 90);

    return {
      ...file,
      learningUndated: file.learningUndated ?? (file.learning?.tokens ?? 0) > 0,
      learning: learns ? {
        ...learning,
        reviews: learning.reviews + Number(source === 'memory'),
        tokens: learning.tokens + usage.totalTokens,
        cost: learning.cost + usage.cost.total,
      } : file.learning,
      usageEvents: [...file.usageEvents.filter((event) => event.at >= cutoff.getTime()), {
        id,
        at,
        provider,
        model,
        source,
        usage: {
          calls: 1,
          tokens: usage.totalTokens,
          input: usage.input,
          output: usage.output,
          cacheRead: usage.cacheRead,
          cacheWrite: usage.cacheWrite,
          cost: usage.cost.total,
          priced: Number(usage.cost.total > 0),
        },
      }],
    };
  });
}

export function memoryUnsafe(text: string): string | null {
  return MEMORY_UNSAFE.find(({ pattern }) => pattern.test(text))?.reason ?? null;
}

export function memoryRedact(text: string, secrets: string[]): string {
  return secrets.filter((secret) => secret.length >= 4).reduce((masked, secret) => masked.replaceAll(secret, '[secret]'), text);
}

export async function memoryCheapModel(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget) {
  const { runtime } = deps.models;
  const memoryUsable = async (provider: string) => (runtime.hasConfiguredAuth(provider) ? runtime.getAvailable(provider).catch(() => []) : []);
  const chosen = target.backgroundModel;
  const chosenFound = chosen ? (await memoryUsable(chosen.provider)).find((model) => model.id === chosen.id) : undefined;

  if (chosenFound) {
    return chosenFound;
  }

  const primary = [target.model, target.fallback].find((model) => model && runtime.hasConfiguredAuth(model.provider)) ?? target.model ?? target.fallback;

  if (!primary) {
    return undefined;
  }

  const own = runtime.getModel(primary.provider, primary.id);
  const listed = await memoryUsable(primary.provider);
  const family = MEMORY_RECAP_MODELS.get(primary.provider);
  const newest = family ? listed.filter((model) => family.test(model.id)).sort((left, right) => right.id.localeCompare(left.id, 'en', { numeric: true })).at(0) : undefined;
  const cheapest = listed.filter((model) => model.cost.input > 0).sort((left, right) => left.cost.input - right.cost.input).at(0);
  const pick = newest ?? cheapest;

  if (!own) {
    return pick;
  }

  return pick && own.cost.input > 0 && pick.cost.input < own.cost.input ? pick : own;
}
