import { Errors, errorsReason } from '@miolo/errors';
import { moduleToolPlain } from '../module/module.utils';
import { cardActionRound } from './card-action.round';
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

  const isChange = tool.writes === true || tool.changes === true || !instance.module.tools?.some(({ changes }) => changes === true);

  try {
    const done = moduleToolPlain(await tool.run(parsed.data, instance.context));

    if (isChange) {
      await cardActionRound(deps, { instanceId, isFresh: true });
    }

    return { status: 'done', ...done };
  } catch (error) {
    if (isChange) {
      await cardActionRound(deps, { instanceId, isFresh: true });
    }

    return { status: 'failed', reason: errorsReason(error) };
  }
}
