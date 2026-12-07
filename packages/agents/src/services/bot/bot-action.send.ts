import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { ConversationBusy } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { ATTACHMENT_BYTES_MAX, ATTACHMENT_ENTRY, attachmentDocument } from '../attachment/attachment.constants';
import { attachmentPath, attachmentWrite } from '../attachment/attachment.utils';
import { questionActionAnswer } from '../question/question-action.answer';
import { botClockText } from './bot-clock.utils';
import { botQueueInterrupt } from './bot-queue.utils';
import { botThreadTouch } from './bot-thread.utils';
import { botToolKey } from './bot-tool.utils';
import { botConfigure, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionSend(deps: BotTypes.BotServiceDeps, { text, hint = '', attachments: uploads, ...params }: BotTypes.BotSendParams): Promise<void> {
  const target = botTarget(deps, params);

  if (!target.on) {
    throw new Errors.VALIDATION_ERROR({ fields: { on: { message: `${target.name} is turned off: turn it on in its settings.` } } });
  }

  const { conversation, harness } = await botConfigure(deps, params);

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
      entry: { kind: ATTACHMENT_ENTRY, data: { text, attachments } },
    }, BACKGROUND_CONTEXT);
  } catch (error) {
    throw error instanceof ConversationBusy ? new Errors.CONFLICT({ cause: error }) : error;
  }

  await botThreadTouch(deps, { ...params, conversationId: Number(conversation.id) }).catch(() => undefined);
}
