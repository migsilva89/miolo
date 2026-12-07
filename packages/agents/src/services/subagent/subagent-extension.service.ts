import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { match, P } from 'ts-pattern';
import { Type } from 'typebox';
import { subagentActionRun } from './subagent-action.run';
import { subagentActionSend } from './subagent-action.send';
import { subagentActionSpawn } from './subagent-action.spawn';
import { subagentActionStop } from './subagent-action.stop';
import { subagentQueryStatus } from './subagent-query.status';
import { subagentTaskAnchor, subagentTaskReporter } from './subagent-task.utils';
import { SUBAGENT } from './subagent.constants';
import { subagentReply } from './subagent.utils';

const subagentName = Type.String({
  minLength: 1,
  maxLength: 64,
  pattern: '^[A-Za-z0-9][A-Za-z0-9_-]*$',
  description: 'Name of the background subagent.',
});

const subagentMessage = Type.String({
  minLength: 1,
  maxLength: 64_000,
  description: 'Message for the subagent.',
});

export function makeSubagentExtensionService() {
  const extension = defineExtension({
    name: SUBAGENT.extension,
    tasks: [subagentTaskAnchor, subagentTaskReporter],
    tools: [
      defineTool({
        name: SUBAGENT.tool,
        description: 'Run a foreground subagent, or spawn, message, and list named background subagents. Foreground run waits for the child answer. Background spawn and send report back as follow-up input.',
        parameters: Type.Object({
          operation: Type.Union([
            Type.Literal('run'),
            Type.Literal('spawn'),
            Type.Literal('send'),
            Type.Literal('status'),
          ]),
          name: Type.Optional(subagentName),
          message: Type.Optional(subagentMessage),
          whenBusy: Type.Optional(Type.Union([Type.Literal('steer'), Type.Literal('followUp')])),
        }),
        replay: 'safe',
        execute: async (args, api, context) => match(args)
          .with({ operation: 'run', message: P.string }, ({ message }) => (
            subagentActionRun({
              api,
              message,
              context,
            })
          ))
          .with({ operation: 'run' }, () => subagentReply('run needs a message.', undefined, true))
          .with({
            operation: 'spawn',
            name: P.string,
            message: P.string,
          }, ({ name, message }) => (
            subagentActionSpawn({
              api,
              name,
              message,
              context,
            })
          ))
          .with({ operation: 'spawn' }, () => subagentReply('spawn needs a name and message.', undefined, true))
          .with({
            operation: 'send',
            name: P.string,
            message: P.string,
          }, ({ name, message }) => (
            subagentActionSend({
              api,
              name,
              message,
              whenBusy: args.whenBusy,
              context,
            })
          ))
          .with({ operation: 'send' }, () => subagentReply('send needs a name and message.', undefined, true))
          .with({ operation: 'status' }, ({ name }) => subagentQueryStatus({
            api,
            name,
            context,
          }))
          .exhaustive(),
      }),
      defineTool({
        name: SUBAGENT.stop,
        description: 'Stop a named background subagent\'s current work. It stays available for later messages.',
        parameters: Type.Object({ name: subagentName }),
        replay: 'unsafe',
        execute: ({ name }, api, context) => subagentActionStop({
          api,
          name,
          context,
        }),
      }),
    ],
  });

  return { extension };
}

