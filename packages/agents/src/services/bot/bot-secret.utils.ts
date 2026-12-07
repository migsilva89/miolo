import { awaitWithContext, BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { defineExtension, defineTool, hook, section, ToolTask } from '@earendil-works/pi-durable';
import { botSecretRule } from '@miolo/contracts';
import { Type } from 'typebox';
import { secretProxyPlaceholder } from '../secret-proxy/secret-proxy.utils';
import { botQuestionChat, botQuestionHide, botQuestionShow } from './bot-question.utils';
import { BOT_SECRET, BOT_SECRET_PROMPT, BOT_SECRETS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type { TaskId } from '@earendil-works/pi-durable';

function botSecretAsking(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  harness: BotTypes.BotOpen['harness'],
  question: { id: number; name: string; hosts: string[]; conversationId: number },
) {
  botQuestionShow(deps, target, {
    question: {
      id: question.id,
      text: `Add ${question.name}`,
      secret: { name: question.name, hosts: question.hosts },
      kind: 'secret',
      choices: [],
      isMultiSelect: false,
      canAlways: false,
    },
    conversationId: question.conversationId,
    cancel: async () => {
      await harness.commit(async (tx) => {
        // SAFETY: secret request ids are the task ids of the bot's own pending bot_secret calls; this one was shown above.
        const doc = await tx.doc(BOT_SECRET, question.id as TaskId);

        if (doc.request?.status === 'pending') {
          doc.request = { ...doc.request, status: 'skipped' };
        }
      }, BACKGROUND_CONTEXT);
    },
  });
}

export function botSecretExtension(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, harness: () => BotTypes.BotOpen['harness']) {
  const ask = defineTool({
    name: 'bot_secret',
    description: 'Ask the owner for a secret such as an API key, token or password. The owner types it into a hidden field and it is stored encrypted; you never see the value. Afterwards your commands read it as $NAME: a placeholder that a proxy replaces with the real value only on HTTPS requests to the listed hosts. Never ask for secrets in text.',
    parameters: Type.Object({
      name: Type.String({ description: 'Upper-case environment variable name, for example STRIPE_API_KEY.' }),
      hosts: Type.Array(Type.String(), { description: 'Hosts the secret may be sent to, for example ["api.stripe.com"] or ["*.example.com"].' }),
    }),
    replay: 'safe',
    execute: async ({ name, hosts }, api, context) => {
      botSecretRule.parse({ name, hosts });

      const request = await api.commit(async (tx) => {
        const doc = await tx.doc(BOT_SECRET, api.taskId);

        doc.request ??= { name, hosts, status: 'pending' };

        return { ...doc.request, chat: await botQuestionChat(tx, api.conversationId) };
      }, context);

      let status = request.status;

      if (status === 'pending') {
        const watch = await harness().watchDoc(BOT_SECRET, api.taskId, context);

        botSecretAsking(deps, target, harness(), {
          id: Number(api.taskId),
          name,
          hosts,
          conversationId: request.chat,
        });

        try {
          status = await awaitWithContext(new Promise<'pending' | 'saved' | 'skipped'>((resolve) => {
            const now = watch?.value.request?.status;

            if (now && now !== 'pending') {
              resolve(now);
            }

            watch?.start(async (call) => {
              const asked = call.kind === 'value' ? call.value.request : undefined;

              if (asked && asked.status !== 'pending') {
                resolve(asked.status);
              }
            });
          }), context);
        } finally {
          await watch?.stop();
          botQuestionHide(deps, target, Number(api.taskId));
        }
      }

      const text = status === 'saved'
        ? `The owner saved ${name} for ${hosts.join(', ')}. Read it as $${name} in commands, only for requests to those hosts, and never print it.`
        : 'The owner skipped this question.';

      return { output: [{ type: 'text', text }] };
    },
  });

  return defineExtension({
    name: BOT_SECRETS,
    tools: [ask],
    sections: [section('secrets', async () => {
      const seen = await deps.secrets.seen(target);

      return seen.length === 0 ? 'No stored secrets yet.' : [BOT_SECRET_PROMPT, ...seen.map(({ name, hosts }) => `$${name}: ${hosts.join(', ')}`)].join('\n');
    })],
    hooks: [hook(ToolTask, {
      afterTool: async (_call, result) => {
        if (!result.output) {
          return result;
        }

        const seen = await deps.secrets.seen(target);
        const values = await Promise.all(seen.map(async (secret) => ({ secret, value: await deps.secrets.source.queries.value({ name: secret.qualified }) })));

        const botSecretRedact = (text: string) => values.reduce((current, { secret, value }) => (
          value && value.length >= 4 ? current.replaceAll(value, secretProxyPlaceholder(secret.qualified)) : current
        ), text);

        return { ...result, output: result.output.map((part) => (part.type === 'text' ? { ...part, text: botSecretRedact(part.text) } : part)) };
      },
    })],
  });
}
