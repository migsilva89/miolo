import type { BotToolArgs } from './bot.types';
import type { ModelService } from './model.types';
import type { JsonObject } from '@earendil-works/pi-durable';
import type { BotJudged, JudgeRule, JudgeSource } from '@miolo/contracts';

export interface JudgeDocument extends JsonObject {
  judged: Record<string, BotJudged>;
}

export interface JudgeKeyStore {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
}

export interface JudgeServiceParams {
  keys: JudgeKeyStore;
  models: ModelService;
  source: () => JudgeSource | null;
  setSource: (source: JudgeSource | null) => void;
  rules: () => JudgeRule[];
  setRules: (rules: JudgeRule[]) => void;
}

export interface JudgeVerdict {
  safe: number | null;
  askFirst: number | null;
  isCut: boolean;
}

export interface JudgeCall {
  bot: string;
  instructions: string;
  asked: string[];
  tool: string;
  arguments: BotToolArgs;
  rules: JudgeRule[];
}
