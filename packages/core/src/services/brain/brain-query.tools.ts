import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { brainNoInput, brainPathInput, brainReadInput, brainSearchInput, brainWriteInput } from '../../types/brain.types';
import { brainActionRefresh } from './brain-action.refresh';
import { brainQueryRead } from './brain-query.read';
import { BRAIN_SEARCH_LIMIT } from './brain.constants';
import { brainFilesDir, brainList, brainReadText, brainSafePath } from './brain.utils';
import type * as BrainTypes from '../../types/brain.types';
import type { BotTarget } from '@miolo/agents';
import type { z } from 'zod';

export function brainQueryTools(deps: BrainTypes.BrainServiceDeps, { dir }: Pick<BotTarget, 'dir'>): BotTarget['tools'] {
  const files = brainFilesDir(dir);

  const brainTool = <Input extends z.ZodObject>(name: string, description: string, input: Input, run: BrainTypes.BrainToolRun<z.infer<Input>>) => {
    const { $schema: _dialect, ...parameters } = input.toJSONSchema({ io: 'input' });

    return {
      name,
      description,
      parameters,
      writes: false,
      isOwn: true,
      ask: () => '',
      run: async (args: BrainTypes.BrainToolArgs) => run(input.parse(args)),
    };
  };

  const brainWrite: typeof brainTool = (...params) => ({ ...brainTool(...params), writes: true });

  const brainOutside = (path: string) => `Refused: ${path} is outside your files folder. Use a path inside it, such as report.md.`;

  return [
    brainWrite('file_write', 'Write a file in your own files folder (reports, drafts). Replaces the file if it exists.', brainWriteInput, async ({ path, text }) => {
      const target = await brainSafePath(files, path);

      if (!target) {
        return brainOutside(path);
      }

      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, text);
      await brainActionRefresh(deps);

      return `Wrote ${path}.`;
    }),
    brainTool('file_read', 'Read a file from your own files folder.', brainPathInput, async ({ path }) => {
      const target = await brainSafePath(files, path);

      return target ? brainReadText(target) : brainOutside(path);
    }),
    brainTool('file_list', 'List the files in your own files folder.', brainNoInput, async () => (await brainList(files)).join('\n') || 'No files yet.'),
    brainTool('brain_search', 'Search everything Miolo knows: spaces, bots, routines, every bot\'s notes and files, and memory modules\' notes. Each result shows its group; pass group to search one group only.', brainSearchInput, async ({ query, group }) => {
      const words = query.toLowerCase().split(/\s+/u);
      const groups = [...new Set(deps.current.graph.points.map((point) => point.group))];
      const wanted = group?.toLowerCase();

      if (wanted !== undefined && !groups.some((each) => each.toLowerCase() === wanted)) {
        return `There is no group "${group}". Groups: ${groups.join(', ')}.`;
      }

      const found = deps.current.graph.points
        .filter((point) => wanted === undefined || point.group.toLowerCase() === wanted)
        .map((point) => {
          const haystack = `${point.label} ${deps.current.texts.get(point.id) ?? point.excerpt}`.toLowerCase();

          return { point, score: words.filter((word) => haystack.includes(word)).length };
        })
        .filter(({ score }) => score > 0)
        .sort((left, right) => right.score - left.score)
        .slice(0, BRAIN_SEARCH_LIMIT);

      return found.map(({ point }) => `${point.id} · ${point.kind} · ${point.group} · ${point.label}\n${point.excerpt}`).join('\n\n') || 'Nothing found.';
    }),
    brainTool('brain_read', 'Read the whole text of a point found with brain_search.', brainReadInput, async ({ id }) => brainQueryRead(deps, { id }).text),
  ];
}
