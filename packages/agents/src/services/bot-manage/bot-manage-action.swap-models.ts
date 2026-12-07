import { collaborationBot } from '../collaboration/collaboration.utils';
import type { botManageSwapModels } from '../../types/bot-manage.types';
import type { BotServiceDeps } from '../../types/bot.types';
import type { BotModel } from '@miolo/contracts';
import type { z } from 'zod';

export async function botManageActionSwapModels(deps: BotServiceDeps, { botIds, from, to, includeFallbacks }: z.output<typeof botManageSwapModels>) {
  const botManageIsFrom = (model: BotModel | null) => model?.provider === from.provider && model.id === from.id;

  const changes = botIds.flatMap((botId) => {
    const { params } = collaborationBot(deps, botId);
    const values = deps.manage.get(params);
    const isPrimary = botManageIsFrom(values.model);
    const isFallback = includeFallbacks && botManageIsFrom(values.fallback);

    return isPrimary || isFallback ? [{ params, values, isPrimary, isFallback }] : [];
  });

  await changes.reduce(async (previous, { params, values, isPrimary, isFallback }) => {
    await previous;
    await deps.manage.set(params, {
      ...values,
      model: isPrimary ? to : values.model,
      fallback: isFallback ? to : values.fallback,
    });
  }, Promise.resolve());

  return {
    primary: changes.filter((change) => change.isPrimary).length,
    fallbacks: changes.filter((change) => change.isFallback).length,
  };
}
