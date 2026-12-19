import { BOT_NO_SPACE } from '@miolo/contracts';
import { cardActionChanged } from './card-action.changed';
import { cardActionRefresh } from './card-action.refresh';
import { cardActionRound } from './card-action.round';
import { cardActionRun } from './card-action.run';
import { cardActionTick } from './card-action.tick';
import { cardQueryData } from './card-query.data';
import { cardQueryList } from './card-query.list';
import { cardQueryWatch } from './card-query.watch';
import { CARD_NO_STATE, CARD_REFRESH_MS, CARD_TICK_MS } from './card.constants';
import { cardEmit, cardStateOf } from './card.utils';
import type * as CardTypes from '../../types/card.types';
import type { CardChange, CardRunInput } from '@miolo/contracts';

export function makeCardService(sources: CardTypes.CardServiceSources) {
  const deps: CardTypes.CardServiceDeps = {
    ...sources,
    states: new Map(),
    shown: new Map(),
    frames: new EventTarget(),
    copies: new Map(),
    reads: new Map(),
    dataAt: new Map(),
    changedAt: new Map(),
    freshNext: new Set(),
    runs: new Set(),
    late: new Map(),
    kept: new Map(),
  };

  setInterval(() => void cardActionTick(deps), CARD_TICK_MS).unref();
  setInterval(() => void cardActionRefresh(deps), CARD_REFRESH_MS).unref();

  return {
    actions: {
      refresh: async (moduleId?: string) => cardActionRefresh(deps, { moduleId }),
      round: async (instanceId: string, options: CardTypes.CardRoundOptions = {}) => cardActionRound(deps, { instanceId, ...options }),
      run: async (params: CardRunInput) => cardActionRun(deps, params),
      wrote: (instanceId: string, changes: CardChange[]) => cardActionChanged(deps, {
        instanceId,
        changes,
        at: Date.now(),
      }),
      botsChanged: (instanceId: string) => {
        if (instanceId === BOT_NO_SPACE) {
          cardEmit(deps, instanceId, CARD_NO_STATE);
        } else if (deps.states.has(instanceId)) {
          cardEmit(deps, instanceId, cardStateOf(deps, instanceId));
        }
      },
    },
    queries: {
      list: () => cardQueryList(deps),
      data: async (params: CardTypes.CardTargetParams) => cardQueryData(deps, params),
      watch: (params: CardTypes.CardWatchParams) => cardQueryWatch(deps, params),
    },
  };
}

export type CardService = ReturnType<typeof makeCardService>;
