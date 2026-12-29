import { memoryRecapSecrets } from '../memory/memory-recap.utils';
import { recallCatchUp, recallIndex, recallScanOf } from '../recall/recall.utils';
import { routineTaskOf } from '../routine/routine-task.utils';
import { botToolKey } from './bot-tool.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

function botBackgroundBlocked(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget): string | null {
  const models = [target.model, target.fallback].flatMap((model) => (model ? [model] : []));

  if (models.length === 0) {
    return `${target.name} has no model`;
  }

  return models.some((model) => deps.models.runtime.hasConfiguredAuth(model.provider)) ? null : `no sign-in for ${models[0]?.provider}`;
}

function botBackgroundNoted(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, conversationId: number) {
  deps.answered.set(botToolKey(target), { at: Date.now(), conversationId });
  deps.onBusy(target);
}

export function botBackgroundRoutineTask(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget) {
  return routineTaskOf({
    blocked: () => botBackgroundBlocked(deps, deps.find(target) ?? target),
    noted: (conversationId) => botBackgroundNoted(deps, target, conversationId),
  });
}

export async function botBackgroundOpened(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, harness: PiDurableTypes.Harness): Promise<void> {
  await recallCatchUp(target.dir, harness, async () => memoryRecapSecrets(deps, target)).catch(() => undefined);
}

export async function botBackgroundAfterRun(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, conversation: PiDurableTypes.Conversation) {
  await recallIndex(target.dir, recallScanOf(conversation), [conversation.id], async () => memoryRecapSecrets(deps, target)).catch(() => undefined);
}
