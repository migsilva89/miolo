import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { moduleGitSources } from '../../types/module.types';
import { moduleBuildId, moduleLoad } from './module.utils';
import type * as ModuleTypes from '../../types/module.types';

function moduleGitRedact(text: string): string {
  return text.replaceAll(/(\w+:\/\/)[^@/\s]+@/gu, '$1***@');
}

export function moduleGitPlainUrl(url: string): string {
  return url.replace(/^(\w+:\/\/)[^@/\s]+@/u, '$1');
}

export async function moduleGitRun(args: string[], cwd: string): Promise<string> {
  const child = (() => {
    try {
      return Bun.spawn(['git', ...args], {
        cwd,
        stdout: 'pipe',
        stderr: 'pipe',
        windowsHide: true,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
    } catch {
      throw new Errors.INTERNAL_ERROR({ internal: 'Git is not installed. On macOS run "xcode-select --install"; on Windows install Git for Windows from git-scm.com.' });
    }
  })();

  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);

  if (code !== 0) {
    throw new Errors.INTERNAL_ERROR({ internal: moduleGitRedact(err.trim() || `git ${args[0] ?? ''} failed`) });
  }

  return out.trim();
}

export function moduleGitSourcesRead(installDir: string): ModuleTypes.ModuleGitSources {
  const file = join(installDir, 'sources.json');

  return existsSync(file) ? moduleGitSources.parse(JSON.parse(readFileSync(file, 'utf8'))) : {};
}

export function moduleGitSourcesWrite(installDir: string, sources: ModuleTypes.ModuleGitSources): void {
  mkdirSync(installDir, { recursive: true });
  writeFileSync(join(installDir, 'sources.json'), `${JSON.stringify(sources, null, 2)}\n`);
}

export async function moduleGitFetch(deps: ModuleTypes.ModuleServiceDeps, { url, ref }: ModuleTypes.ModuleGitRequest): Promise<ModuleTypes.ModuleGitFetched> {
  const staging = join(deps.installDir, '.staging', randomUUID());

  mkdirSync(join(deps.installDir, '.staging'), { recursive: true });

  try {
    await moduleGitRun(['clone', '--depth', '1', ...(ref ? ['--branch', ref] : []), '--', url, staging], deps.installDir);

    const commit = await moduleGitRun(['rev-parse', 'HEAD'], staging);

    rmSync(join(staging, '.git'), { recursive: true, force: true });

    if (existsSync(join(staging, 'package.json'))) {
      const install = Bun.spawn([process.execPath, 'install', '--production', '--ignore-scripts'], {
        cwd: staging,
        stdout: 'ignore',
        stderr: 'pipe',
        windowsHide: true,
      });

      if (await install.exited !== 0) {
        throw new Errors.INTERNAL_ERROR({ internal: `bun install failed: ${(await new Response(install.stderr).text()).trim()}` });
      }
    }

    const module = await moduleLoad(staging, deps);

    if (!module) {
      throw new Errors.INTERNAL_ERROR({ internal: 'This repository has no module.ts at its top' });
    }

    await module.stop?.();
    deps.logs.delete(staging);
    rmSync(join(deps.buildDir, moduleBuildId(staging)), { recursive: true, force: true });

    const { id, requirements } = module.definition;

    if (requirements?.miolo && !Bun.semver.satisfies(deps.version, requirements.miolo)) {
      throw new Errors.INTERNAL_ERROR({ internal: `it needs Miolo ${requirements.miolo}, and this is ${deps.version}` });
    }

    return { staging, id, commit };
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}
