import { awaitWithContext, BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { defineExtension, defineTool, section } from '@earendil-works/pi-durable';
import { Type } from 'typebox';
import { botQuestionChat, botQuestionHide, botQuestionShow } from './bot-question.utils';
import { BOT_ACCOUNT, BOT_ACCOUNT_PROMPT, BOT_ACCOUNTS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type { TaskId } from '@earendil-works/pi-durable';

export function botAccountExtension(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, harness: () => BotTypes.BotOpen['harness']) {
  const list = defineTool({
    name: 'account_list',
    description: 'The outside accounts connected on this computer (id, service, address, what it was connected for, whether it needs the owner), '
      + 'and the services an account can be connected to with the ways each offers. Read it before account_connect, so a connected account is reused.',
    parameters: Type.Object({}),
    replay: 'safe',
    execute: async () => ({
      output: [{
        type: 'text',
        text: JSON.stringify({
          accounts: deps.accounts.list().map(({ connectorName: _name, ...account }) => account),
          services: deps.accounts.connectors().map(({ id, name, ways }) => ({
            id,
            name,
            ways: ways.map((way) => (way.kind === 'mcp' ? { kind: 'mcp', url: way.url } : { kind: way.kind === 'oauth' ? 'sign-in' : 'app-password', for: way.scopes })),
          })),
        }),
      }],
    }),
  });

  const connect = defineTool({
    name: 'account_connect',
    description: 'Ask the owner to connect an outside account, such as their Outlook or Gmail, in the chat. They sign in on the service\'s own page or paste an app password into a hidden field; '
      + 'you never see a password or a token. Answers the new account id, which goes into a space\'s `accounts` setting. Use the service id and the scope names from account_list.',
    parameters: Type.Object({
      connector: Type.String({ description: 'The service id from account_list, for example microsoft or google.' }),
      scopes: Type.Array(Type.String(), { description: 'What the account is for, by the names in account_list, for example ["mail"] or ["calendar"].' }),
      why: Type.String({ description: 'Shown to the owner: what it is for, for example "Connect your work Outlook for the Mail space".' }),
    }),
    replay: 'safe',
    execute: async ({ connector, scopes, why }, api, context) => {
      const request = await api.commit(async (tx) => {
        const doc = await tx.doc(BOT_ACCOUNT, api.taskId);

        doc.request ??= {
          connector,
          scopes,
          status: 'pending',
          accountId: null,
        };

        return { ...doc.request, chat: await botQuestionChat(tx, api.conversationId) };
      }, context);

      let answer = { status: request.status, accountId: request.accountId };

      if (answer.status === 'pending') {
        const watch = await harness().watchDoc(BOT_ACCOUNT, api.taskId, context);

        botQuestionShow(deps, target, {
          question: {
            id: Number(api.taskId),
            text: why,
            secret: null,
            kind: 'account',
            choices: [],
            isMultiSelect: false,
            canAlways: false,
            account: { connector, scopes },
          },
          conversationId: request.chat,
          cancel: async () => {
            await harness().commit(async (tx) => {
              // SAFETY: account request ids are the task ids of the bot's own pending account_connect calls; this one was shown above.
              const doc = await tx.doc(BOT_ACCOUNT, Number(api.taskId) as TaskId);

              if (doc.request?.status === 'pending') {
                doc.request = { ...doc.request, status: 'skipped' };
              }
            }, BACKGROUND_CONTEXT);
          },
        });

        try {
          answer = await awaitWithContext(new Promise<typeof answer>((resolve) => {
            const now = watch?.value.request;

            if (now && now.status !== 'pending') {
              resolve({ status: now.status, accountId: now.accountId });
            }

            watch?.start(async (call) => {
              const asked = call.kind === 'value' ? call.value.request : undefined;

              if (asked && asked.status !== 'pending') {
                resolve({ status: asked.status, accountId: asked.accountId });
              }
            });
          }), context);
        } finally {
          await watch?.stop();
          botQuestionHide(deps, target, Number(api.taskId));
        }
      }

      const connected = deps.accounts.list().find((item) => item.id === answer.accountId);

      const text = answer.status === 'connected' && connected
        ? `The owner connected ${connected.account} (${connected.connectorName}). Its account id is ${connected.id}; put it in the space's accounts setting.`
        : 'The owner skipped connecting an account.';

      return { output: [{ type: 'text', text }] };
    },
  });

  const use = defineTool({
    name: 'account_use',
    description: 'Let a space read a connected account: adds the account id to the space\'s accounts setting. For this bot\'s own space or a space it looks after. The owner approves it first.',
    parameters: Type.Object({
      spaceId: Type.String({ description: 'The space id, from space_list or this chat.' }),
      accountId: Type.String({ description: 'The account id from account_list or account_connect.' }),
    }),
    replay: 'unsafe',
    execute: async ({ spaceId, accountId }, _api, context) => {
      const account = deps.accounts.list().find((item) => item.id === accountId);

      if (spaceId !== target.instanceId && !target.spaces.some((space) => space.id === spaceId)) {
        return { output: [{ type: 'text', text: `Refused: ${spaceId} is neither this bot's space nor one it looks after.` }] };
      }

      if (!account) {
        return { output: [{ type: 'text', text: `No account ${accountId}; read account_list.` }] };
      }

      const key = await awaitWithContext(deps.spaces.accountUse({
        instanceId: spaceId,
        id: accountId,
        connector: account.connector,
      }), context);

      const text = key
        ? `${spaceId} now reads ${account.account} through its ${key} setting.`
        : `${spaceId} has no setting for ${account.connectorName} accounts; its module needs an accounts field first.`;

      return { output: [{ type: 'text', text }] };
    },
  });

  return defineExtension({
    name: BOT_ACCOUNTS,
    tools: [list, connect, use],
    sections: [section('accounts', async () => (deps.accounts.connectors().length === 0 ? 'No account services are set up.' : BOT_ACCOUNT_PROMPT))],
  });
}
