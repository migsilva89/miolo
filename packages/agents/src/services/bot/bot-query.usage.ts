import { memoryUsageRead } from '../memory/memory.utils';
import { botToolKey } from './bot-tool.utils';
import { botUsageStorageGroup, botUsageStorageRead } from './bot-usage-storage.utils';
import { BOT_USAGE_ACTIVITY_PAGE, BOT_USAGE_MEASURES } from './bot.constants';
import type { BotUsageCall, BotUsageRecordedCall } from '../../types/bot-usage.types';
import type { BotServiceDeps } from '../../types/bot.types';
import type * as ContractsTypes from '@miolo/contracts';

export function botQueryUsage(deps: BotServiceDeps, input: ContractsTypes.UsageInput): ContractsTypes.UsageReport {
  function botUsageSum(calls: Iterable<ContractsTypes.UsageCall>): ContractsTypes.UsageMeasure {
    const total = { calls: 0, tokens: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, priced: 0 };

    for (const { usage } of calls) {
      for (const key of BOT_USAGE_MEASURES) {
        total[key] += usage[key];
      }
    }

    return total;
  }

  function botUsageDay(at: number): number {
    return new Date(at).setHours(0, 0, 0, 0);
  }

  function botUsageAddDays(at: number, days: number): number {
    const day = new Date(at);

    return day.setDate(day.getDate() + days);
  }

  const today = botUsageDay(Date.now());
  const first = botUsageAddDays(today, 1 - input.days);
  const end = botUsageAddDays(today, 1);
  let partial = false;
  let undated = false;
  const calls: BotUsageCall[] = [];

  const bots = deps.all().flatMap((identity) => {
    const target = deps.find(identity);

    if (!target) {
      return [];
    }

    const key = botToolKey(identity);

    const selected = (input.instanceId === undefined || input.instanceId === identity.instanceId)
      && (input.botId === undefined || input.botId === identity.botId);

    let records: BotUsageRecordedCall[] = [];

    if (selected) {
      try {
        records = botUsageStorageRead(target.dir, first).filter((record) => record.at < end);
      } catch {
        partial = true;
      }

      try {
        const memory = memoryUsageRead(target.dir);

        undated ||= memory.learningUndated ?? (memory.learning?.tokens ?? 0) > 0;

        for (const event of memory.usageEvents) {
          if (event.at >= first && event.at < end) {
            records.push({
              ...event,
              runId: `background:${event.id}`,
              label: null,
            });
          }
        }
      } catch {
        partial = true;
      }

      for (const record of records) {
        calls.push({ ...record, botKey: key });
      }
    }

    return [{ ...identity, key, name: target.name, space: target.label, face: target.face, usage: botUsageSum(records) }];
  });

  const day = input.day === undefined ? undefined : botUsageDay(input.day);
  const daily = botUsageStorageGroup(calls, (call) => botUsageDay(call.at));
  const models = botUsageStorageGroup(calls, ({ provider, model }) => JSON.stringify([provider, model]));
  const activity = day === undefined ? calls : daily.get(day) ?? [];
  const matching = input.source === undefined ? activity : activity.filter((call) => call.source === input.source);
  const groupedRuns = botUsageStorageGroup(matching, (call) => JSON.stringify([call.botKey, call.runId]));

  const runs = [...groupedRuns.entries()].map(([id, entries]): ContractsTypes.UsageActivity => {
    const firstCall = entries[0];

    const activityCalls = entries.map(({ at, provider, model, usage }) => ({ at, provider, model, usage }));

    return {
      id,
      botKey: firstCall.botKey,
      source: firstCall.source,
      label: firstCall.label,
      at: activityCalls.reduce((latest, call) => Math.max(latest, call.at), 0),
      usage: botUsageSum(activityCalls),
      calls: activityCalls.sort((a, b) => a.at - b.at),
    };
  }).sort((a, b) => b.at - a.at);

  return {
    totals: botUsageSum(calls),
    bots,
    days: Array.from({ length: input.days }, (_, i) => {
      const at = botUsageAddDays(first, i);
      const groups = botUsageStorageGroup(daily.get(at) ?? [], (call) => call.botKey);

      return { at, bots: Object.fromEntries([...groups.entries()].map(([key, rows]) => [key, botUsageSum(rows)])) };
    }),
    models: [...models.values()].map((rows) => {
      const model = rows[0];

      return { provider: model.provider, model: model.model, usage: botUsageSum(rows) };
    }),
    activity: runs.slice(input.offset, input.offset + BOT_USAGE_ACTIVITY_PAGE),
    more: runs.length > input.offset + BOT_USAGE_ACTIVITY_PAGE,
    partial,
    undated,
  };
}
