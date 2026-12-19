import { Errors, errorsReason } from '@miolo/errors';
import { ModuleToolLate } from '../module/module-tool-late.utils';
import { moduleToolPlain } from '../module/module.utils';
import { cardActionChanged } from './card-action.changed';
import type * as CardTypes from '../../types/card.types';
import type { CardRunInput, CardRunResult } from '@miolo/contracts';

export async function cardActionRun(
  deps: CardTypes.CardServiceDeps,
  { instanceId, tool: name, input, isAllowed }: CardRunInput,
): Promise<CardRunResult> {
  const instance = deps.running().find((candidate) => candidate.context.instanceId === instanceId);

  if (!instance) {
    throw new Errors.NOT_FOUND({ resource: 'instance', resourceId: instanceId });
  }

  const tool = instance.module.tools?.find((candidate) => candidate.name === name);

  if (!tool) {
    throw new Errors.NOT_FOUND({ resource: 'tool', resourceId: name });
  }

  const parsed = tool.input.safeParse(input);

  if (!parsed.success) {
    return { status: 'failed', reason: parsed.error.issues.map((issue) => issue.message).join('; ') };
  }

  if (tool.writes && !isAllowed) {
    return { status: 'ask', question: await tool.ask?.(parsed.data) ?? `${tool.description.split(/(?<=\.)\s/u)[0]?.replace(/\.$/u, '') ?? tool.name}?` };
  }

  const isGuarded = tool.writes === true || tool.changes === true;
  const key = JSON.stringify([instanceId, name, parsed.data]);

  if (isGuarded && deps.runs.has(key)) {
    return { status: 'running' };
  }

  if (isGuarded) {
    deps.runs.add(key);
  }

  const isChange = isGuarded || !instance.module.tools?.some(({ changes }) => changes === true);

  try {
    const { changes, ...done } = moduleToolPlain(await tool.run(parsed.data, instance.context));
    const at = Date.now();

    deps.runs.delete(key);

    if (isChange || changes.length > 0) {
      cardActionChanged(deps, {
        instanceId,
        changes,
        at,
      });
    }

    return { status: 'done', ...done, at };
  } catch (error) {
    if (!(error instanceof ModuleToolLate)) {
      deps.runs.delete(key);

      if (isChange) {
        cardActionChanged(deps, {
          instanceId,
          changes: [],
          at: Date.now(),
        });
      }

      return { status: 'failed', reason: errorsReason(error) };
    }

    const late: CardTypes.CardLate = { at: Date.now(), end: null };

    if (isChange) {
      deps.late.set(instanceId, [...deps.late.get(instanceId) ?? [], late]);
    }

    void error.settled.then((end) => {
      late.end = end;
      deps.runs.delete(key);
    });

    return { status: 'late', text: error.message, at: late.at };
  }
}
