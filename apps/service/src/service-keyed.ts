import { makeJudgeService, makeVoiceService, makeWebSearchService } from '@miolo/agents';
import { SERVICE_JUDGE_SECRETS, SERVICE_VOICE_SECRETS, SERVICE_WEB_SEARCH_SECRETS } from './service.constants';
import type { ServiceAccountsParams } from './types/service.types';
import type { ModelService } from '@miolo/agents';

export function serviceKeyed(dataDir: string, models: ModelService, { secrets, instances }: ServiceAccountsParams) {
  const webSearch = makeWebSearchService({
    keys: secrets.queries.store(SERVICE_WEB_SEARCH_SECRETS),
    source: () => instances.queries.webSearchSource(),
    setSource: (source) => instances.actions.webSearchSource(source),
  });

  const judge = makeJudgeService({
    keys: secrets.queries.store(SERVICE_JUDGE_SECRETS),
    models,
    source: () => instances.queries.judgeSource(),
    setSource: (source) => instances.actions.judgeSource(source),
    rules: () => instances.queries.judgeRules(),
    setRules: (rules) => instances.actions.judgeRules(rules),
  });

  const voice = makeVoiceService({
    keys: secrets.queries.store(SERVICE_VOICE_SECRETS),
    dataDir,
    settings: () => instances.queries.voice(),
  });

  return { webSearch, judge, voice };
}
