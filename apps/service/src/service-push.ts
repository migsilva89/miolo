import { SERVICE_PUSH_EVERY_MS, SERVICE_PUSH_JOB_MS } from './service.constants';
import type { ServicePushNotice, ServicePushParams } from './types/service.types';

function servicePushLink(instanceId: string, botId: string | null): string {
  const params = new URLSearchParams({ space: instanceId });

  if (botId) {
    params.set('bot', botId);
  }

  return `/?mobile&${params.toString()}`;
}

function servicePushNotice(title: string, body: string, url: string, tag: string, bot: string | null): ServicePushNotice {
  return {
    title,
    body,
    url,
    tag,
    bot,
  };
}

export function servicePush({ list, send }: ServicePushParams) {
  const seen = { isFirst: true, asking: new Set<string>(), needing: new Set<string>(), busySince: new Map<string, number>() };

  const servicePushRound = () => {
    const now = Date.now();
    const notices: ServicePushNotice[] = [];
    const asking = new Set<string>();
    const needing = new Set<string>();

    for (const instance of list()) {
      if (instance.enabled && instance.state.level === 'needs-you') {
        needing.add(instance.id);

        if (!seen.needing.has(instance.id)) {
          notices.push(servicePushNotice(`${instance.label} needs you`, instance.state.reason || 'Open it to see why.', servicePushLink(instance.id, null), `space:${instance.id}`, null));
        }
      }

      for (const bot of instance.bots) {
        const key = `${instance.id}/${bot.id}`;
        const since = seen.busySince.get(key);

        if (bot.on && bot.asking) {
          asking.add(key);

          if (!seen.asking.has(key)) {
            notices.push(servicePushNotice(`${bot.name} asks you`, 'Open the chat to answer.', servicePushLink(instance.id, bot.id), `ask:${key}`, key));
          }
        }

        if (bot.busy && since === undefined) {
          seen.busySince.set(key, now);
        }

        if (!bot.busy && since !== undefined) {
          seen.busySince.delete(key);

          if (now - since >= SERVICE_PUSH_JOB_MS && !bot.asking) {
            notices.push(servicePushNotice(`${bot.name} finished`, 'Open the chat to see what it did.', servicePushLink(instance.id, bot.id), `done:${key}`, key));
          }
        }
      }
    }

    seen.asking = asking;
    seen.needing = needing;

    if (seen.isFirst) {
      seen.isFirst = false;

      return;
    }

    notices.forEach((notice) => void send(notice));
  };

  setInterval(servicePushRound, SERVICE_PUSH_EVERY_MS);
}
