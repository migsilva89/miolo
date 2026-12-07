import { formatSkillsForPrompt, getAgentDir, loadSkills } from '@earendil-works/pi-coding-agent';
import { createRegistry } from '@earendil-works/pi-durable';
import { BOT_SKILLS_ALWAYS } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { match } from 'ts-pattern';
import { botPluginDefinition } from '../../types/bot-plugin.types';
import { SKILL_MIOLO_MARK } from '../skill/skill.constants';
import type { BotTarget } from '../../types/bot.types';
import type { Extension } from '@earendil-works/pi-durable';
import type { BotSkill, BotSkillEntry } from '@miolo/contracts';

const BOT_CORE_SKILLS = process.env.MIOLO_SERVICE_BUILT === 'true' ? join(import.meta.dir, 'skills') : fileURLToPath(new URL('../../skills', import.meta.url));

const instructionNames = ['AGENTS.override.md', 'AGENTS.md', 'AGENTS.MD', 'CLAUDE.md', 'CLAUDE.MD'];
const pluginIndexes = ['index.ts', 'index.js', 'index.mjs'];

function botResourcesInstructionFailure(path: string): Error {
  return new Errors.VALIDATION_ERROR({ fields: { instructions: { message: `Cannot read instructions at ${path}.` } } });
}

async function botResourcesOptionalStat(path: string) {
  return stat(path).catch((error: unknown) => match(error)
    .with({ code: 'ENOENT' }, () => null)
    .otherwise(() => {
      throw error;
    }));
}

function botResourcesPluginWarning(path: string, detail: string): void {
  process.stderr.write(`Skipping plugin ${path}: ${detail}\n`);
}

export function botResourcesMioloOn(target: BotTarget, name: string): boolean {
  return target.managesSpaces || BOT_SKILLS_ALWAYS.includes(name) ? !target.offSkills.includes(name) : target.onSkills.includes(name);
}

function botResourcesMioloUsed(target: BotTarget, name?: string): boolean {
  return target.artifacts || target.managesSpaces || target.buildsModules !== 'off'
    || (name === undefined ? BOT_SKILLS_ALWAYS.some((always) => botResourcesMioloOn(target, always)) : BOT_SKILLS_ALWAYS.includes(name));
}

function botResourcesCatalog(target: BotTarget) {
  const local = [join(target.dir, '.agents', 'skills'), join(target.dir, '.pi', 'skills'), ...(botResourcesMioloUsed(target) ? [BOT_CORE_SKILLS] : [])];

  const shared = target.inherit.includes('skills')
    ? [join(homedir(), '.agents', 'skills'), join(getAgentDir(), 'skills')]
    : [];

  const paths = [...local, ...shared].filter(existsSync);

  const result = loadSkills({
    cwd: target.dir,
    agentDir: getAgentDir(),
    includeDefaults: false,
    skillPaths: paths,
  });

  return result.skills.map((skill) => ({
    ...skill,
    isShared: !local.some((path) => skill.filePath.startsWith(`${path}${sep}`)),
    isOwn: botResourcesSkillFolders(target).bot.some((path) => skill.filePath.startsWith(`${path}${sep}`)),
  }));
}

export function botResourcesSkillFolders(target: BotTarget) {
  return {
    bot: [join(target.dir, '.agents', 'skills'), join(target.dir, '.pi', 'skills')],
    computer: [join(getAgentDir(), 'skills'), join(homedir(), '.agents', 'skills')],
    miolo: BOT_CORE_SKILLS,
  };
}

export function botResourcesSkillEntries(target: BotTarget, learned: Set<string>): BotSkillEntry[] {
  const folders = botResourcesSkillFolders(target);
  const isInherited = target.inherit.includes('skills');
  const paths = [...folders.bot, folders.miolo, ...folders.computer].filter(existsSync);

  const result = loadSkills({
    cwd: target.dir,
    agentDir: getAgentDir(),
    includeDefaults: false,
    skillPaths: paths,
  });

  const botResourcesInside = (roots: string[], path: string) => roots.some((root) => path.startsWith(`${root}${sep}`));
  const ownRoot = folders.computer.slice(0, 1).filter(existsSync).map((root) => realpathSync(root));

  return result.skills.map((skill) => {
    const folder = dirname(skill.filePath);

    const source = match(skill.filePath)
      .when((path) => botResourcesInside(folders.bot, path), () => (learned.has(basename(folder)) ? 'learned' as const : 'bot' as const))
      .when((path) => botResourcesInside([folders.miolo], path), () => 'miolo' as const)
      .otherwise(() => 'computer' as const);

    const isOwnFolder = basename(skill.filePath) === 'SKILL.md' && ![...folders.bot, ...folders.computer].includes(folder);

    const isEditable = isOwnFolder && match(source)
      .with('bot', 'learned', () => true)
      .with('computer', () => existsSync(join(folder, SKILL_MIOLO_MARK)) && !lstatSync(folder).isSymbolicLink() && botResourcesInside(ownRoot, realpathSync(skill.filePath)))
      .with('miolo', () => false)
      .exhaustive();

    const isActive = match(source)
      .with('computer', () => isInherited && (target.sharedSkills === null || target.sharedSkills.includes(skill.name)))
      .with('miolo', () => botResourcesMioloUsed(target, skill.name) && botResourcesMioloOn(target, skill.name))
      .otherwise(() => !target.offSkills.includes(skill.name));

    return {
      name: skill.name,
      description: skill.description,
      path: skill.filePath,
      source,
      isEditable,
      isActive,
      instructions: isEditable ? botResourcesSkillBody(skill.filePath) : null,
    };
  });
}

function botResourcesSkillBody(path: string): string {
  const text = readFileSync(path, 'utf8');

  return (/^---\r?\n[\s\S]*?\r?\n---\r?\n?([\s\S]*)$/u.exec(text)?.[1] ?? text).trim();
}

export function botResourcesSharedSkills(): BotSkill[] {
  const agentDir = getAgentDir();
  const skillPaths = [join(homedir(), '.agents', 'skills'), join(agentDir, 'skills')].filter(existsSync);

  const { skills } = loadSkills({
    cwd: agentDir,
    agentDir,
    includeDefaults: false,
    skillPaths,
  });

  return skills.map((skill) => ({ name: skill.name, description: skill.description, path: skill.filePath }));
}

export function botResourcesSkillsPrompt(target: BotTarget): string {
  const selected = botResourcesCatalog(target).filter((skill) => {
    if (skill.filePath.startsWith(`${BOT_CORE_SKILLS}${sep}`)) {
      return botResourcesMioloUsed(target, skill.name) && botResourcesMioloOn(target, skill.name);
    }

    return skill.isOwn
      ? !target.offSkills.includes(skill.name)
      : !skill.isShared || target.sharedSkills === null || target.sharedSkills.includes(skill.name);
  });

  return formatSkillsForPrompt(selected, 'read');
}

async function botResourcesInstructionFile(path: string): Promise<string | null> {
  try {
    const entry = await botResourcesOptionalStat(path);

    if (!entry) {
      return null;
    }

    if (entry.isFile()) {
      return await realpath(path);
    }

    if (!entry.isDirectory()) {
      return null;
    }

    const candidates = await Promise.all(instructionNames.map(async (name) => {
      const candidate = join(path, name);
      return (await botResourcesOptionalStat(candidate))?.isFile() ? realpath(candidate) : null;
    }));

    return candidates.find((candidate) => candidate !== null) ?? null;
  } catch {
    throw botResourcesInstructionFailure(path);
  }
}

export async function botResourcesInstructions(target: BotTarget): Promise<string> {
  const paths = [
    ...(target.inherit.includes('agentsFile') ? [getAgentDir(), join(homedir(), '.agents')] : []),
    target.dir,
  ];

  const files = await Promise.all(paths.map(botResourcesInstructionFile));
  const unique = [...new Set(files.filter((file): file is string => file !== null))];

  const blocks = await Promise.all(unique.map(async (file) => {
    try {
      return `# Instructions from ${file}\n${await readFile(file, 'utf8')}`;
    } catch {
      throw botResourcesInstructionFailure(file);
    }
  }));

  return blocks.join('\n\n');
}

async function botResourcesPluginFiles(path: string): Promise<string[]> {
  try {
    const canonical = await realpath(path);
    const entry = await stat(canonical);

    if (entry.isFile()) {
      return ['.ts', '.js', '.mjs'].includes(extname(canonical)) ? [canonical] : [];
    }

    if (!entry.isDirectory()) {
      return [];
    }

    const children = await readdir(canonical, { withFileTypes: true });

    const results = await Promise.all(children
      .filter((child) => !child.name.startsWith('.') && !['node_modules', '.git'].includes(child.name))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(async (child) => {
        const file = join(canonical, child.name);

        if (child.isDirectory() || (child.isSymbolicLink() && (await stat(file).catch(() => null))?.isDirectory())) {
          const indexes = await Promise.all(pluginIndexes.map((index) => realpath(join(file, index)).catch(() => null)));
          const found = indexes.find((index) => index !== null);

          return found ? [found] : [];
        }

        return botResourcesPluginFiles(file);
      }));

    return results.flat();
  } catch (error) {
    if (!match(error).with({ code: 'ENOENT' }, () => true).otherwise(() => false)) {
      botResourcesPluginWarning(path, error instanceof Error ? error.message : String(error));
    }
    return [];
  }
}

export async function botResourcesPlugins(target: BotTarget): Promise<Extension[]> {
  const paths = [join(target.dir, '.agents', 'plugins'), join(target.dir, '.pi', 'plugins')];

  if (target.inherit.includes('plugins')) {
    paths.push(join(homedir(), '.agents', 'plugins'));
  }

  const files = [...new Set((await Promise.all(paths.map(botResourcesPluginFiles))).flat())];

  const loaded = await Promise.all(files.map(async (file) => {
    try {
      const candidate = (await import(pathToFileURL(file).href)).default;
      const parsed = botPluginDefinition.safeParse(candidate);

      if (!parsed.success) {
        botResourcesPluginWarning(file, parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '));
        return null;
      }

      // SAFETY: the plugin definition schema checked the imported extension's runtime contract.
      const extension = candidate as Extension;
      createRegistry().install(extension);

      return extension;
    } catch (error) {
      botResourcesPluginWarning(file, error instanceof Error ? error.message : String(error));
      return null;
    }
  }));

  return loaded.filter((extension): extension is Extension => extension !== null);
}
