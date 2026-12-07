import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { Type } from 'typebox';
import { reactionToggle } from './reaction.utils';

export function reactionToolsExtension(onChange: () => void) {
  const react = defineTool({
    name: 'bot_react',
    description: 'Add or remove one emoji reaction on an earlier message. Without entryId, react to the latest user message.',
    parameters: Type.Object({
      entryId: Type.Optional(Type.Integer({ minimum: 1 })),
      emoji: Type.String({ minLength: 1, maxLength: 64 }),
      isPresent: Type.Boolean(),
    }, { additionalProperties: false }),
    replay: 'unsafe',
    execute: async ({ entryId: requested, emoji, isPresent }, api, context) => {
      const entryId = requested ?? (await api.commit((tx) => tx.scanEntries({
        conversationId: api.conversationId,
        order: 'descending',
      }, 50), context)).items.find((entry) => entry.model?.[0]?.role === 'user')?.id;

      if (!entryId) {
        throw new Errors.NOT_FOUND({ resource: 'entry', resourceId: 0 });
      }

      await api.commit(async (tx) => reactionToggle(tx, {
        conversationId: api.conversationId,
        entryId,
        emoji,
        isPresent,
      }), context);

      onChange();

      return { output: [{
        type: 'text',
        text: JSON.stringify({
          entryId,
          emoji,
          isPresent,
        }),
      }] };
    },
  });

  return defineExtension({ name: 'miolo.reaction-tools', tools: [react] });
}
