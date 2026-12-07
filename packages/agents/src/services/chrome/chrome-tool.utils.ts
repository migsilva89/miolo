import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import {
  chromeChooseInput,
  chromeChooseParameters,
  chromeNone,
  chromeNoneParameters,
  chromeOpen,
  chromeOpenParameters,
  chromePressInput,
  chromePressParameters,
  chromeRefInput,
  chromeRefParameters,
  chromeTabInput,
  chromeTabParameters,
  chromeTypeInput,
  chromeTypeParameters,
} from '../../types/chrome.types';
import { CHROME_MISSING, CHROME_PREFIX, CHROME_PROMPT } from './chrome.constants';
import { chromeFind, chromeRun } from './chrome.utils';
import type { BotTarget } from '../../types/bot.types';
import type { ChromeOutcome } from '../../types/chrome.types';
import type { ComputerBotTools } from '../../types/computer.types';
import type { JsonObject } from '@earendil-works/pi-durable';
import type { TSchema } from 'typebox';
import type { z } from 'zod';

function chromeToolsExtension(program: string) {
  const chromeTool = <S extends z.ZodType>(
    name: string,
    description: string,
    parameters: TSchema,
    schema: S,
    commands: (input: z.output<S>) => string[][],
  ) => defineTool({
      name: `${CHROME_PREFIX}${name}`,
      description,
      parameters,
      replay: 'unsafe',
      execute: async (params, _api, context) => {
        const parsed = schema.safeParse(params);

        if (!parsed.success) {
          return { output: [{ type: 'text' as const, text: parsed.error.issues.map((issue) => issue.message).join('; ') }], isError: true };
        }

        const outcome = await commands(parsed.data).reduce<Promise<ChromeOutcome | null>>(async (previous, args) => {
          const done = await previous;

          return done?.isError ? done : chromeRun(program, args, context.abortSignal);
        }, Promise.resolve(null));

        return { output: [{ type: 'text' as const, text: outcome?.text ?? 'Done.' }], isError: outcome?.isError ?? false };
      },
    });

  const tools = [
    chromeTool('open', 'Open a page in the owner\'s Chrome, in a new tab unless newTab is false.', chromeOpenParameters, chromeOpen, ({ address, newTab }) => [newTab ? ['tab', 'new', address] : ['open', address]]),
    chromeTool('read', 'Read the page in the owner\'s Chrome: its text and numbered references (@e1, @e2…) for links, buttons, fields and lists.', chromeNoneParameters, chromeNone, () => [['snapshot']]),
    chromeTool('tabs', 'List the tabs of the owner\'s Chrome, with their numbers.', chromeNoneParameters, chromeNone, () => [['tab', 'list']]),
    chromeTool('switch_tab', 'Switch the owner\'s Chrome to a tab, by its number from chrome_tabs.', chromeTabParameters, chromeTabInput, ({ tab }) => [['tab', String(tab)]]),
    chromeTool('back', 'Go back to the previous page in the owner\'s Chrome.', chromeNoneParameters, chromeNone, () => [['back']]),
    chromeTool('click', 'Click a link or button in the owner\'s Chrome, by its reference from chrome_read.', chromeRefParameters, chromeRefInput, ({ ref }) => [['click', ref]]),
    chromeTool('type', 'Type text into a field in the owner\'s Chrome, by its reference from chrome_read. It replaces what the field held.', chromeTypeParameters, chromeTypeInput, ({ ref, text }) => [['fill', ref, text]]),
    chromeTool('choose', 'Choose an option in a list (select) in the owner\'s Chrome, by the list\'s reference and the option\'s name.', chromeChooseParameters, chromeChooseInput, ({ ref, option }) => [['focus', ref], ...Array.from(option, (character) => ['press', character === ' ' ? 'Space' : character])]),
    chromeTool('press', 'Press a key in the owner\'s Chrome, on the element that has focus (Enter submits most forms).', chromePressParameters, chromePressInput, ({ key }) => [['press', key]]),
  ];

  return defineExtension({ name: 'miolo.chrome', tools });
}

export async function chromeToolsForBot(target: Pick<BotTarget, 'chrome' | 'name'>): Promise<ComputerBotTools> {
  if (!target.chrome) {
    return { extensions: [], readOnly: [], questions: [], prompt: '' };
  }

  const program = await chromeFind();

  if (!program) {
    return { extensions: [], readOnly: [], questions: [], prompt: `# The owner's Chrome\n${CHROME_MISSING}` };
  }

  const chromeToolAsk = (verb: string) => (args: JsonObject) => `${target.name} wants to ${verb} in your Chrome: ${JSON.stringify(args).slice(0, 300)}`;

  return {
    extensions: [chromeToolsExtension(program)],
    readOnly: ['chrome_read', 'chrome_tabs'],
    questions: [
      ['chrome_open', chromeToolAsk('open a page')],
      ['chrome_switch_tab', chromeToolAsk('switch tabs')],
      ['chrome_back', chromeToolAsk('go back')],
      ['chrome_click', chromeToolAsk('click')],
      ['chrome_type', chromeToolAsk('type')],
      ['chrome_choose', chromeToolAsk('choose an option')],
      ['chrome_press', chromeToolAsk('press a key')],
    ],
    prompt: CHROME_PROMPT,
  };
}
