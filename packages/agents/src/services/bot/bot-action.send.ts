import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { ConversationBusy } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { questionOwnerAnswer } from '../../types/question.types';
import { ATTACHMENT_BYTES_MAX, ATTACHMENT_ENTRY, attachmentDocument } from '../attachment/attachment.constants';
import { attachmentPath, attachmentWrite } from '../attachment/attachment.utils';
import { questionActionAnswer } from '../question/question-action.answer';
import { QUESTION_OWNER_ANSWER } from '../question/question.constants';
import { botClockText } from './bot-clock.utils';
import { botQueueInterrupt } from './bot-queue.utils';
import { botThreadTouch } from './bot-thread.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_SEND_RECENT } from './bot.constants';
import { botConfigure, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionSend(deps: BotTypes.BotServiceDeps, { text, hint = '', attachments: uploads, requestId, ...params }: BotTypes.BotSendParams): Promise<void> {
  const target = botTarget(deps, params);

  if (!target.on) {
    throw new Errors.VALIDATION_ERROR({ fields: { on: { message: `${target.name} is turned off: turn it on in its settings.` } } });
  }

  const { conversation, harness } = await botConfigure(deps, params);
  const request = requestId === undefined ? undefined : `miolo.send:${requestId}`;

  const isDelivered = request !== undefined && await harness.commit(async (tx) => {
    if (await tx.submissionByRequest(conversation.id, request)) {
      return true;
    }

    const recent = await tx.scanEntries({ conversationId: conversation.id, order: 'descending' }, BOT_SEND_RECENT);

    return recent.items.some((entry) => entry.kind === QUESTION_OWNER_ANSWER && questionOwnerAnswer.safeParse(entry.data).data?.requestId === request);
  }, BACKGROUND_CONTEXT);

  if (isDelivered) {
    return;
  }

  const waiting = uploads.length === 0
    ? deps.questions.get(botToolKey(params))?.find((wait) => wait.question.kind === 'question' && wait.question.secret === null && String(wait.conversationId) === String(conversation.id))
    : undefined;

  if (waiting) {
    const typed = text.trim();
    const isChoice = waiting.question.choices.includes(typed);

    await questionActionAnswer({
      harness,
      conversationId: conversation.id,
      questionId: waiting.question.id,
      choices: isChoice ? [typed] : [],
      other: isChoice ? null : typed,
      requestId: request,
    });

    return;
  }

  const attachments = await Promise.all(uploads.map(async (upload) => {
    const data = Buffer.from(upload.data, 'base64');

    if (data.length === 0 || data.length > ATTACHMENT_BYTES_MAX) {
      throw new Errors.VALIDATION_ERROR({ fields: { attachments: { message: 'Each attachment must be at most 10 MB.' } } });
    }

    return attachmentWrite({
      dir: target.dir,
      conversationId: String(conversation.id),
      name: upload.name,
      mediaType: upload.mediaType,
      data,
      by: 'owner',
    });
  }));

  if (attachments.length > 0) {
    await conversation.commit(async (tx) => {
      const doc = await tx.doc(attachmentDocument, conversation.id);

      for (const attachment of attachments) {
        doc.files[attachment.id] = attachment;
      }
    }, BACKGROUND_CONTEXT);
  }

  const said = hint ? `${text}\n\n${hint}` : text;

  const content = attachments.length === 0 ? said : [
    said,
    'Attachments:',
    ...attachments.map((attachment) => `- ${JSON.stringify(attachment.name)} (${attachment.mediaType}) at ${JSON.stringify(attachmentPath(String(conversation.id), attachment))}`),
  ].filter(Boolean).join('\n\n');

  if (target.whenBusy === 'interrupt') {
    await botQueueInterrupt({ harness, conversation });
  }

  try {
    await conversation.submit({
      type: 'input',
      content: botClockText(content, Date.now()),
      whenBusy: target.whenBusy === 'steer' ? 'steer' : 'followUp',
      requestId: request,
      entry: { kind: ATTACHMENT_ENTRY, data: { text, attachments } },
    }, BACKGROUND_CONTEXT);
  } catch (error) {
    throw error instanceof ConversationBusy ? new Errors.CONFLICT({ cause: error }) : error;
  }

  await botThreadTouch(deps, { ...params, conversationId: Number(conversation.id) }).catch(() => undefined);
}
