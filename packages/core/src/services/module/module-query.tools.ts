import { isAppError } from '@miolo/errors';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { moduleImportDefinition, moduleToolAllowInput, moduleToolEditInput, moduleToolExamplesInput, moduleToolImportInput, moduleToolLookInput, moduleToolNewInput, moduleToolScopeInput, moduleToolTargetInput, moduleToolWriteInput } from '../../types/module.types';
import { FONT_SET } from '../font/font.constants';
import { moduleActionAddRoot } from './module-action.add-root';
import { moduleActionReload } from './module-action.reload';
import { moduleBuildFileList } from './module-build.utils';
import { moduleDepsInstall, moduleDepsWanted } from './module-deps.utils';
import { moduleLookDispatch } from './module-look.utils';
import { MODULE_LOOK_CLOSED, MODULE_LOOK_SLOW, MODULE_LOOK_WAIT_MS, MODULE_TOOL_LOG_LINES } from './module.constants';
import { moduleBuildId, moduleLoad, moduleRoot } from './module.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { BotTool } from '@miolo/agents';
import type { ModuleLookResultInput } from '@miolo/contracts';
import type { z } from 'zod';

export function moduleQueryTools(context: ModuleTypes.ModuleContext, scope: ModuleTypes.ModuleToolScope): BotTool[] {
  const { state, installDir } = context;

  const moduleToolRefusal = (input: object): string => {
    const { id, spaceId } = moduleToolScopeInput.parse(input);

    if (scope.modules === null) {
      return '';
    }

    if (spaceId !== undefined && !scope.spaces.includes(spaceId)) {
      return `Refused: ${spaceId} is not one of your spaces.`;
    }

    if (id === undefined) {
      return '';
    }

    if (!scope.modules.includes(id)) {
      return `Refused: ${id} is not the module of one of your spaces.`;
    }

    return state.found.sources.get(id)?.isCustom ? '' : `Refused: the module ${id} ships with Miolo and cannot be changed here.`;
  };

  const moduleToolShared = (input: object): string => {
    const { id } = moduleToolScopeInput.parse(input);
    const shared = id === undefined ? [] : scope.sharedWith(id);

    return shared.length > 0 ? ` It also changes ${shared.length === 1 ? 'the space' : 'the spaces'} ${shared.map((label) => `"${label}"`).join(', ')}.` : '';
  };

  const moduleTool = <Input extends z.ZodObject>(spec: ModuleTypes.ModuleToolSpec<Input>): BotTool => {
    const { $schema: _dialect, ...parameters } = spec.input.toJSONSchema({ io: 'input' });

    return {
      name: spec.name,
      description: spec.description,
      parameters,
      writes: spec.ask !== null,
      isOwn: false,
      ask: (args) => {
        const input = spec.input.parse(args);
        const question = spec.ask?.(input) ?? '';

        return question ? `${question}${moduleToolShared(input)}` : '';
      },
      run: async (args) => {
        if (!state.isCustomAllowed) {
          return 'Refused: modules from outside Miolo are off. Call module_allow to ask the owner to turn them on, then try again';
        }

        try {
          const input = spec.input.parse(args);

          return moduleToolRefusal(input) || await spec.run(input);
        } catch (error) {
          if (isAppError(error)) {
            return `Refused: ${error.internal}`;
          }

          throw error;
        }
      },
    };
  };

  const moduleToolImported = (dir: string) => {
    const file = join(moduleRoot(dir), 'module.ts');
    const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const moduleField = (name: string) => new RegExp(`\\b${name}\\s*:\\s*(['"\`])([^'"\`]+)\\1`, 'u').exec(text)?.[2];

    return moduleImportDefinition.safeParse({ id: moduleField('id'), name: moduleField('name') }).data;
  };

  const moduleToolDir = (id: string, isWrite: boolean): string => {
    const source = state.found.sources.get(id);
    const examples = new Set(context.examples());
    const fromInstall = source ? relative(installDir, source.dir) : '..';
    const isMine = !fromInstall.startsWith('..') && !isAbsolute(fromInstall);

    const isReadable = isMine || examples.has(id) || scope.modules?.includes(id) === true;

    if (!source || (isWrite && !source.isCustom) || (!isWrite && source.isCustom && !isReadable)) {
      return '';
    }

    return source.dir;
  };

  const moduleToolCatalogue = () => {
    const ui = dirname(Bun.resolveSync('@miolo/ui/package.json', context.hostDir));
    const entry = readFileSync(join(ui, 'src', 'entry.browser.ts'), 'utf8');
    const notes = readFileSync(join(ui, 'src', 'components', 'README.md'), 'utf8').split(/^### /mu).slice(1);
    const names = [...entry.matchAll(/^export \{([^}]+)\}/gmu)].flatMap((match) => match[1].split(',').map((name) => name.trim().split(/\s+as\s+/u).at(-1) ?? '')).filter(Boolean);

    return names.map((name) => ({ name, notes: notes.find((note) => note.startsWith(`${name}\n`))?.slice(name.length).trim() ?? 'No notes yet.' }));
  };

  const moduleToolTemplate = () => join(dirname(Bun.resolveSync('@miolo/module-kit/package.json', context.hostDir)), '..', 'module-template');

  const moduleToolReference = () => {
    const kit = dirname(Bun.resolveSync('@miolo/module-kit/package.json', context.hostDir));
    const types = join(kit, 'src', 'types');

    return {
      connecting: readFileSync(join(kit, 'CONNECTING.md'), 'utf8'),
      data: readFileSync(join(kit, 'DATA.md'), 'utf8'),
      design: readFileSync(join(kit, 'DESIGN.md'), 'utf8'),
      types: readdirSync(types).sort().map((name) => `// ${name}\n${readFileSync(join(types, name), 'utf8')}`).join('\n'),
    };
  };

  const moduleToolExamples = (): string[] => [...state.found.sources.entries()]
    .filter(([id, source]) => state.found.modules.has(id) && (!source.isCustom || context.examples().includes(id)))
    .map(([id]) => id);

  const { $schema: _allowDialect, ...allowParameters } = moduleToolAllowInput.toJSONSchema({ io: 'input' });

  const allowTool: BotTool = {
    name: 'module_allow',
    description: 'Ask the owner to let Miolo run modules made outside it, such as the ones you build. Call it once, when another module tool says they are off.',
    parameters: allowParameters,
    writes: true,
    isOwn: false,
    ask: () => 'Let Miolo run modules made outside it, such as the ones bots build? They run with Miolo\'s access to your files, the network and your keys. You can turn this off in Settings → Modules.',
    run: async () => {
      if (!state.isCustomAllowed) {
        await context.onAllow();
      }

      return 'Modules from outside Miolo are on. Go on building.';
    },
  };

  const tools = [
    allowTool,
    moduleTool({
      name: 'module_examples',
      description: 'Start here before building a module, and read it once. With no input: the module format, the module-kit types, how to keep a space\'s data (where it lives, JSON or SQLite, tables, tools, staying fresh), how to connect to a service (keys, sign-ins, command-line tools), how to make a Board look finished, the example modules, the @miolo/ui components and the font families Miolo ships. With module: that module\'s files. With module and files: those files in one call.',
      input: moduleToolExamplesInput,
      ask: null,
      run: async ({ module, file, files }) => {
        if (!module) {
          return JSON.stringify({
            format: readFileSync(join(moduleToolTemplate(), 'MODULE.md'), 'utf8'),
            ...moduleToolReference(),
            examples: moduleToolExamples().map((id) => ({ id, name: state.found.modules.get(id)?.definition.name ?? id })),
            components: moduleToolCatalogue(),
            fonts: {
              use: 'Miolo ships these free families, offline, in the window and in mocks. Name one in CSS (font-family: "Host Grotesk", sans-serif) with one of its weights; never link a web font or put a font file in a module.',
              families: FONT_SET.map(({ family, weights, italic }) => ({ family, weights, italic })),
            },
          });
        }

        const dir = moduleToolDir(module, false);

        if (!dir) {
          return `Refused: "${module}" is not in the catalogue or among the modules you made`;
        }

        const wanted = files ?? (file ? [file] : []);

        if (wanted.length === 0) {
          return JSON.stringify(moduleBuildFileList(dir));
        }

        const known = new Set(moduleBuildFileList(dir));

        return wanted.map((name) => {
          const path = resolve(dir, name);

          return known.has(relative(dir, path)) ? `// ${name}\n${readFileSync(path, 'utf8')}` : `// ${name}\nRefused: not a file of ${module}`;
        }).join('\n\n');
      },
    }),
    moduleTool({
      name: 'module_new',
      description: 'Start a new module from the module template, in a folder of its own; answers with its folder and files. Then change its files with module_write, check it with module_check and load it with module_reload.',
      input: moduleToolNewInput,
      ask: ({ id, name }) => (existsSync(join(installDir, id)) || state.found.sources.has(id)
        ? `The module "${id}" already exists, so it will not be created again. Yes still lets this bot change, check and reload its files.`
        : `Create the module "${name}" (${id})? Yes also lets this bot write, check and reload its files.`),
      run: async ({ id, name, description, icon, miniBoard }) => {
        const dir = join(installDir, id);

        if (existsSync(dir) || state.found.sources.has(id)) {
          return `Refused: a module called "${id}" already exists`;
        }

        const template = moduleToolTemplate();

        const moduleLeftOut = (path: string) => path.endsWith(`${sep}MODULE.md`) || (!miniBoard && /[/\\]peek(\.module\.css|\.tsx)$/u.test(path));

        cpSync(template, dir, { recursive: true, filter: (path) => !relative(template, path).split(sep).includes('node_modules') && !moduleLeftOut(path) });
        writeFileSync(join(dir, 'module.ts'), [
          "import type { ModuleDefinition } from '@miolo/module-kit';",
          '',
          `export default ${JSON.stringify({
            id,
            name,
            description: description ?? '',
            icon: icon ?? '🧩',
            version: '0.0.1',
          })} satisfies ModuleDefinition;`,
          '',
        ].join('\n'));
        await moduleActionAddRoot(context, { dir: installDir });

        return JSON.stringify({
          id,
          dir,
          files: moduleBuildFileList(dir),
        });
      },
    }),
    moduleTool({
      name: 'module_import',
      description: 'Install a module made outside Miolo (by the owner or another tool) from its folder: copies it into Miolo, installs its libraries and answers with its id and files. Then module_check, fix with module_edit, module_reload and space_add, as for a module you built.',
      input: moduleToolImportInput,
      ask: ({ dir }) => {
        const found = moduleToolImported(dir);
        const wanted = found ? Object.entries(moduleDepsWanted(moduleRoot(dir))).map(([name, spec]) => `${name}@${spec}`) : [];

        return found
          ? `Install the module "${found.name}" (${found.id}) from ${dir}${wanted.length > 0 ? `, with ${wanted.join(', ')}` : ''}? Yes also lets this bot check, fix and reload it.`
          : `Install a module from ${dir}?`;
      },
      run: async ({ dir }) => {
        const from = moduleRoot(dir);
        const found = moduleToolImported(dir);

        if (!found) {
          return `Refused: ${dir} holds no module.ts with a plain id (lowercase letters, digits and dashes) and name`;
        }

        const to = join(installDir, found.id);

        if (existsSync(to) || state.found.sources.has(found.id)) {
          return `Refused: a module called "${found.id}" already exists; change the id in its module.ts first`;
        }

        cpSync(from, to, { recursive: true, filter: (path) => !relative(from, path).split(sep).some((part) => part === 'node_modules' || part.startsWith('.')) });

        const installed = Object.keys(moduleDepsWanted(to)).length > 0 ? await moduleDepsInstall(to, join(context.depsDir, moduleBuildId(to))) : [];

        await moduleActionAddRoot(context, { dir: installDir });

        return JSON.stringify({
          id: found.id,
          dir: to,
          libraries: installed,
          files: moduleBuildFileList(to),
        });
      },
    }),
    moduleTool({
      name: 'module_write',
      description: 'Write one file of a module you are building (only modules from outside Miolo). The whole file: its new content replaces the old.',
      input: moduleToolWriteInput,
      ask: ({ id, path, content }) => `Write ${path} in the module ${id} (${content.split('\n').length} lines)?`,
      run: async ({ id, path, content }) => {
        const dir = moduleToolDir(id, true);
        const file = resolve(dir, path);
        const inside = relative(dir, file);

        if (!dir || inside.startsWith('..') || isAbsolute(inside) || inside.split(sep).some((part) => part === 'node_modules' || part.startsWith('.'))) {
          return `Refused: ${path} is not a file this bot may write`;
        }

        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, content);

        return `Wrote ${inside}. Run module_check, then module_reload.`;
      },
    }),
    moduleTool({
      name: 'module_edit',
      description: 'Change part of one file of a module you are building: each edit replaces exact text that appears once in the file. Use it instead of rewriting the whole file with module_write.',
      input: moduleToolEditInput,
      ask: ({ id, path, edits }) => `Change ${path} in the module ${id} (${edits.length} ${edits.length === 1 ? 'edit' : 'edits'})?`,
      run: async ({ id, path, edits }) => {
        const dir = moduleToolDir(id, true);
        const file = resolve(dir, path);
        const inside = relative(dir, file);

        if (!dir || inside.startsWith('..') || isAbsolute(inside) || !existsSync(file) || inside.split(sep).some((part) => part === 'node_modules' || part.startsWith('.'))) {
          return `Refused: ${path} is not a file of ${id} this bot may change`;
        }

        const before = readFileSync(file, 'utf8');
        const missing = edits.find(({ oldText }) => before.split(oldText).length !== 2);

        if (missing) {
          return `Refused: this text must appear exactly once in ${inside}: ${missing.oldText.slice(0, 120)}`;
        }

        const spots = edits
          .map(({ oldText, newText }) => ({ start: before.indexOf(oldText), end: before.indexOf(oldText) + oldText.length, newText }))
          .sort((left, right) => left.start - right.start);

        if (spots.some((spot, index) => index > 0 && spot.start < (spots[index - 1]?.end ?? 0))) {
          return `Refused: two edits in ${inside} change the same text; merge them into one`;
        }

        writeFileSync(file, spots.reduceRight((text, { start, end, newText }) => text.slice(0, start) + newText + text.slice(end), before));

        return `Changed ${inside}. Run module_check, then module_reload.`;
      },
    }),
    moduleTool({
      name: 'module_install',
      description: 'Install the npm libraries a module you are building lists under "dependencies" in its package.json, so its card, Board and service can import them. Only libraries written in JavaScript: install scripts never run, and a library with parts built for one system is refused. Then run module_check.',
      input: moduleToolTargetInput,
      ask: ({ id }) => {
        const dir = moduleToolDir(id, true);
        const wanted = dir ? Object.entries(moduleDepsWanted(dir)).map(([name, spec]) => `${name}@${spec}`) : [];

        return `Install ${wanted.length > 0 ? wanted.join(', ') : 'no libraries'} for the module ${id}?`;
      },
      run: async ({ id }) => {
        const dir = moduleToolDir(id, true);

        if (!dir) {
          return `Refused: "${id}" is not a module you may build`;
        }

        const installed = await moduleDepsInstall(dir, join(context.depsDir, moduleBuildId(dir)));

        return installed.length > 0 ? `Installed ${installed.join(', ')}. Run module_check, then module_reload.` : 'Nothing to install: package.json lists no libraries besides Miolo\'s own (zod, react, @miolo/*).';
      },
    }),
    moduleTool({
      name: 'module_check',
      description: 'Build a module and start it once, without replacing what runs. Answers OK, or the errors to fix.',
      input: moduleToolTargetInput,
      ask: null,
      run: async ({ id }) => {
        const dir = moduleToolDir(id, true);

        if (!dir) {
          return `Refused: "${id}" is not a module you may build`;
        }

        const checks = join(context.buildDir, '.checks');

        try {
          const module = await moduleLoad(dir, {
            ...context,
            buildDir: checks,
            onBroken: () => undefined,
          });

          await module?.stop?.();

          return module ? `OK: ${module.definition.name} builds, starts and passes its checks.` : 'Problem: module.ts is missing';
        } catch (error) {
          return `Problem: ${isAppError(error) ? error.internal : String(error)}`;
        } finally {
          rmSync(join(checks, moduleBuildId(dir)), { recursive: true, force: true });
        }
      },
    }),
    moduleTool({
      name: 'module_reload',
      description: 'Load the new version of a module. If it fails, the earlier version keeps running and the error comes back.',
      input: moduleToolTargetInput,
      ask: ({ id }) => `Reload the module ${id}?`,
      run: async ({ id }) => {
        const reason = await moduleActionReload(context, { id });

        return reason ? `Did not reload; the earlier version still runs. ${reason}` : `Reloaded ${id}. A space can now be added for it.`;
      },
    }),
    moduleTool({
      name: 'module_logs',
      description: 'The last lines a module from outside Miolo wrote (console.log and errors).',
      input: moduleToolTargetInput,
      ask: null,
      run: async ({ id }) => {
        const dir = state.found.sources.get(id)?.dir ?? '';

        return (context.logs.get(dir) ?? []).slice(-MODULE_TOOL_LOG_LINES).join('\n') || 'Nothing written yet.';
      },
    }),
    moduleTool({
      name: 'space_look',
      description: 'See a space as the owner does: pictures of its card and its Board (ask for parts to get the mini Board (peek) or the Board on a phone, 390 px wide). With tab, width or click: one picture of the Board at that width, after opening that tab or pressing that button (and of the dialog or menu it opened). Use it after module_reload, look at every tab this way, and fix what looks wrong before you say it is done. Never change a module only to look at it.',
      input: moduleToolLookInput,
      ask: null,
      run: async ({ spaceId, tab, width, click, parts }) => {
        if (state.lookListeners.size === 0) {
          return MODULE_LOOK_CLOSED;
        }

        const id = crypto.randomUUID();

        const looked = await new Promise<Pick<ModuleLookResultInput, 'pictures' | 'notes'> | null>((done) => {
          const timer = setTimeout(() => {
            state.looks.delete(id);
            done(null);
          }, MODULE_LOOK_WAIT_MS);

          state.looks.set(id, {
            instanceId: spaceId,
            tab,
            width,
            click,
            parts,
            listener: null,
            resolve: (shown) => {
              clearTimeout(timer);
              done(shown);
            },
          });
          moduleLookDispatch(state);
        });

        if (!looked) {
          return MODULE_LOOK_SLOW;
        }

        const pictures = looked.pictures.filter(({ data }) => data.length > data.indexOf(',') + 1);
        const notes = looked.notes ?? [];
        const said = pictures.length > 0 ? `Pictures of ${spaceId}: ${pictures.map(({ part }) => part).join(', ')}.` : `${spaceId} shows nothing: no card, mini Board or Board was drawn.`;

        return {
          text: [said, ...notes].join('\n'),
          images: pictures.map(({ data }) => ({ data: data.slice(data.indexOf(',') + 1), mimeType: 'image/png' })),
        };
      },
    }),
  ];

  return scope.modules === null ? tools : tools.filter((tool) => tool.name !== 'module_new' && tool.name !== 'module_import');
}
