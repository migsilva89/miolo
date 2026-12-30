import { defineTask } from '@earendil-works/pi-durable';
import { botTalkStoreSet } from '../bot/bot-talk-store.utils';
import { botToolKey } from '../bot/bot-tool.utils';
import { collaborationActionDeliver } from './collaboration-action.deliver';
import { collaborationActionNote } from './collaboration-action.note';
import { COLLABORATION, collaborationThreadLinks, collaborationThreads } from './collaboration.constants';
import { collaborationBot, collaborationFailureNote, collaborationTalkId, collaborationThreadLabel } from './collaboration.utils';
import type * as CollaborationTypes from '../../types/collaboration.types';
import type { BotTalk } from '@miolo/contracts';

function collaborationDeliveryTalk(bots: CollaborationTypes.CollaborationDeps['bots'], task: { id: number; startedAt?: number; input: CollaborationTypes.CollaborationDeliveryInput }): BotTalk | null {
  const { input } = task;

  const collaborationDeliverySide = (id: string, name: string) => {
    const params = bots.all().find((bot) => botToolKey(bot) === id);

    return params ? { instanceId: params.instanceId, botId: params.botId, name } : null;
  };

  const from = collaborationDeliverySide(input.senderId, input.senderName);
  const to = collaborationDeliverySide(input.recipientId, input.recipientName);

  return from && to ? {
    deliveryId: collaborationTalkId(input.senderId, task.id),
    from,
    to,
    conversationId: input.recipientConversationId,
    threadName: input.threadName,
    kind: input.mode,
    state: 'waiting',
    asking: false,
    startedAt: task.startedAt ?? Date.now(),
    endedAt: null,
  } : null;
}

function collaborationDeliveryTalkEnd(bots: CollaborationTypes.CollaborationDeps['bots'], talk: BotTalk | null | undefined, state: 'done' | 'failed') {
  const live = talk ? bots.talks.get(talk.deliveryId) : undefined;

  if (live?.endedAt === null) {
    botTalkStoreSet(bots, {
      ...live,
      state,
      endedAt: Date.now(),
    });
  }
}

function collaborationDeliveryReport(input: CollaborationTypes.CollaborationDeliveryInput, result: CollaborationTypes.CollaborationResult) {
  if (result.status === 'answered') {
    const thread = input.threadName === null ? '' : ` in thread ${collaborationThreadLabel(input.recipientName, input.recipientConversationId)} (${input.threadName})`;

    return `[${input.recipientName} replied privately${thread}. Tell the owner what matters in a short message; do not message ${input.recipientName} again about this.]\n\n${result.text}`;
  }

  return result.reason === 'aborted' ? null : collaborationFailureNote(input.recipientName, result.reason);
}

export function collaborationDeliveryTask(deps: Pick<CollaborationTypes.CollaborationDeps, 'bots' | 'harness'>) {
  return defineTask<CollaborationTypes.CollaborationDeliveryInput, CollaborationTypes.CollaborationDeliveryState, CollaborationTypes.CollaborationResult>({
    name: COLLABORATION.delivery,
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async (task, api, context) => {
        const { input } = task;
        const harness = await deps.harness(collaborationBot(deps.bots, input.recipientId).params).catch(() => null);
        const talk = collaborationDeliveryTalk(deps.bots, task);

        if (talk) {
          botTalkStoreSet(deps.bots, talk);
        }

        const delivering = harness
          ? collaborationActionDeliver({ harness }, {
            taskId: task.id,
            input,
            startedAt: talk?.startedAt ?? task.startedAt ?? Date.now(),
            placed: () => {
              const live = talk ? deps.bots.talks.get(talk.deliveryId) : undefined;

              if (live?.state === 'waiting') {
                botTalkStoreSet(deps.bots, { ...live, state: 'answering' });
              }
            },
            context,
          })
          : Promise.resolve<CollaborationTypes.CollaborationResult>({ status: 'unanswered', reason: 'Recipient bot is unavailable.' });

        const result = await delivering.catch((error: unknown) => {
          collaborationDeliveryTalkEnd(deps.bots, talk, 'failed');
          throw error;
        });

        collaborationDeliveryTalkEnd(deps.bots, talk, result.status === 'answered' ? 'done' : 'failed');

        if (input.threadName !== null) {
          const now = Date.now();

          await harness?.commit(async (tx) => {
            const thread = new Map(Object.entries((await tx.doc(collaborationThreads)).threads)).get(String(input.recipientConversationId));

            if (thread) {
              thread.lastAt = now;
            }
          }, context).catch(() => undefined);
          await api.commit(async (tx) => {
            const link = new Map(Object.entries((await tx.doc(collaborationThreadLinks)).links)).get(`${input.recipientId}:${input.recipientConversationId}`);

            if (link) {
              link.lastAt = now;
            }

            return undefined;
          }, context).catch(() => undefined);
        }

        if (harness && !(result.status === 'unanswered' && result.reason === 'aborted')) {
          await collaborationActionNote({ harness }, {
            taskId: task.id,
            input,
            result,
            context,
          });
        }

        await api.commit(() => (input.mode === 'ask'
          ? { status: 'terminal' as const, outcome: { status: 'completed' as const, result } }
          : { status: 'running' as const, checkpoint: { phase: 'report' as const, result, report: collaborationDeliveryReport(input, result) } }), context);
      },
      report: async (task, api, context) => {
        const { result, report } = task.state.checkpoint;

        if (report !== null) {
          const sender = await api.conversation(api.conversationId, context);

          await sender?.submit({
            type: 'input',
            content: report,
            whenBusy: 'followUp',
            requestId: `miolo.reply:${task.input.requestId}`,
            entry: {
              kind: COLLABORATION.reply,
              data: {
                from: task.input.recipientName,
                text: result.status === 'answered' ? result.text : report,
                fromBotId: task.input.recipientId,
                toBotId: task.input.senderId,
                deliveryId: task.id,
                hops: task.input.hops - 1,
              },
            },
          }, context);
        }

        await api.commit(() => ({ status: 'terminal', outcome: { status: 'completed', result } }), context);
      },
    },
    abort: async (task, api, context) => {
      const { recipientId, recipientConversationId, senderId } = task.input;

      collaborationDeliveryTalkEnd(deps.bots, deps.bots.talks.get(collaborationTalkId(senderId, task.id)), 'failed');

      await (async () => {
        const recipient = await deps.harness(collaborationBot(deps.bots, recipientId).params);

        if (recipientConversationId !== (await recipient.root(context)).id) {
          await (await recipient.conversation(recipientConversationId, context))?.abort(context);
        }
      })().catch(() => undefined);

      await api.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), context);
    },
  });
}
