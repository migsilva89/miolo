import { awaitWithContext, BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { match } from 'ts-pattern';
import { Type } from 'typebox';
import { botQuestionChat, botQuestionHide, botQuestionShow } from '../bot/bot-question.utils';
import { QUESTION_TIMEOUT_MS, questionDocument } from './question.constants';
import { questionAnswerText } from './question.utils';
import type * as BotTypes from '../../types/bot.types';

export function makeQuestionExtensionService(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget) {
  const ask = defineTool({
    name: 'bot_question',
    description: 'Ask the owner a question with choices when their decision is needed. Wait for the answer before continuing. The owner can always write an answer of their own instead, so never add an "Other" choice.',
    parameters: Type.Object({
      text: Type.String({ minLength: 1, maxLength: 4_000 }),
      choices: Type.Array(Type.String({ minLength: 1, maxLength: 200 }), { minItems: 1, maxItems: 8 }),
      isMultiSelect: Type.Optional(Type.Boolean({ description: 'Allow more than one choice.' })),
    }, { additionalProperties: false }),
    replay: 'safe',
    execute: async ({ text, choices, isMultiSelect }, api, context) => {
      const stored = await api.commit(async (tx) => {
        const doc = await tx.doc(questionDocument, api.taskId);
        const chat = await botQuestionChat(tx, api.conversationId);

        doc.question ??= {
          id: Number(api.taskId),
          conversationId: chat,
          text,
          choices: [...new Set(choices)],
          isMultiSelect: isMultiSelect ?? false,
          status: 'pending',
          answer: null,
          other: null,
          expiresAt: Date.now() + QUESTION_TIMEOUT_MS,
        };

        return {
          ...doc.question,
          choices: [...doc.question.choices],
          answer: doc.question.answer ? [...doc.question.answer] : null,
        };
      }, context);

      if (stored.status === 'pending') {
        const watch = await api.watchDoc(questionDocument, api.taskId, context);
        let timer: ReturnType<typeof setTimeout> | undefined;

        botQuestionShow(deps, target, {
          question: {
            id: stored.id,
            text: stored.text,
            secret: null,
            kind: 'question',
            choices: [...stored.choices],
            isMultiSelect: stored.isMultiSelect,
            canAlways: false,
          },
          conversationId: stored.conversationId,
          cancel: async () => {
            await api.commit(async (tx) => {
              const doc = await tx.doc(questionDocument, api.taskId);

              if (doc.question?.status === 'pending') {
                doc.question = { ...doc.question, status: 'cancelled' };
              }
            }, BACKGROUND_CONTEXT);
          },
        });

        try {
          await awaitWithContext(new Promise<void>((resolve) => {
            timer = setTimeout(resolve, Math.max(0, stored.expiresAt - Date.now()));

            if (watch?.value.question?.status !== 'pending') {
              resolve();
            }

            watch?.start(async (call) => {
              if (call.kind !== 'value' || call.value.question?.status !== 'pending') {
                resolve();
              }
            });
          }), context);
        } finally {
          clearTimeout(timer);
          await watch?.stop();
          botQuestionHide(deps, target, stored.id);
        }
      }

      return api.commit(async (tx) => {
        const doc = await tx.doc(questionDocument, api.taskId);

        if (doc.question?.status === 'pending') {
          doc.question = { ...doc.question, status: 'expired' };
        }

        return match(doc.question?.status)
          .with('answered', () => ({ output: [{ type: 'text' as const, text: questionAnswerText(doc.question?.answer ?? [], doc.question?.other ?? null) }] }))
          .with('cancelled', () => ({ output: [{ type: 'text' as const, text: 'The owner cancelled this question without answering. Carry on without it, and do not ask it again unless they bring it up.' }] }))
          .otherwise(() => ({ isError: true, output: [{ type: 'text' as const, text: 'The question expired without an answer.' }] }));
      }, context);
    },
  });

  return defineExtension({ name: 'miolo.questions', tools: [ask] });
}
