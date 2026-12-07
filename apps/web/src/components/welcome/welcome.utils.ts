import { providerModelNewest } from '@miolo/contracts';
import { WELCOME_AI_FEATURED } from './welcome.constants';
import type * as ContractsTypes from '@miolo/contracts';

export function welcomeAiRecommended(models: ContractsTypes.ProviderModel[], providerId: string): ContractsTypes.ProviderModel | null {
  const prefix = WELCOME_AI_FEATURED.find((featured) => featured.id === providerId)?.recommended;
  const best = prefix ? providerModelNewest(models, providerId, prefix) : null;

  return best ?? models.find((model) => model.provider === providerId) ?? null;
}

export function welcomeBotCopy(name: string, spaceName: string, isAwake: boolean, isSuggested: boolean) {
  if (isAwake) {
    return { title: `${name} is ready`, text: `It works only in your ${spaceName} and asks before it changes anything. Talk to it here or in the space.` };
  }

  return {
    title: `Meet ${name}, your ${spaceName} bot`,
    text: `${isSuggested ? `${spaceName} suggests this bot. ` : ''}Rename it and pick a colour here, or Customise what it does, how it asks and which AI it uses. You can make more bots later.`,
  };
}

export function welcomeBotShown(params: {
  custom: ContractsTypes.BotSettings | null;
  name: string | null;
  color: ContractsTypes.BotFace['color'] | null;
  space: ContractsTypes.InstanceSummary | null;
  base: ContractsTypes.ModuleBotSuggestion;
}) {
  const { custom, name, color, space, base } = params;
  const first = space?.bots[0];

  if (custom) {
    return { name: custom.name, face: custom.face };
  }

  return {
    name: name ?? first?.name ?? base.name,
    face: { body: base.face.body, color: color ?? first?.face.color ?? base.face.color },
  };
}

export function welcomeAiLine(how: string, isConnected: boolean, here: ContractsTypes.ProviderDetected | null) {
  if (isConnected) {
    return 'Every bot thinks with your plan.';
  }

  if (here) {
    return `Signed in on this computer${here.email ? ` as ${here.email}` : ''}${here.plan ? ` · ${here.plan}` : ''}`;
  }

  return how;
}
