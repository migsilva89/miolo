import { awaitWithContext, BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { resizeImage } from '@earendil-works/pi-coding-agent';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { browserPage, browserShot } from '@miolo/contracts';
import { match } from 'ts-pattern';
import {
  browserToolClick,
  browserToolClickParameters,
  browserToolListParameters,
  browserToolNone,
  browserToolNoneParameters,
  browserToolOpen,
  browserToolOpenParameters,
  browserToolPress,
  browserToolPressParameters,
  browserToolTakeover,
  browserToolTakeoverParameters,
  browserToolType,
  browserToolTypeParameters,
} from '../../types/browser-tool.types';
import { browserHeldTab, browserOpened } from '../../types/browser.types';
import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import { attachmentPath, attachmentWrite } from '../attachment/attachment.utils';
import { botQuestionChat } from '../bot/bot-question.utils';
import { ROUTINE } from '../routine/routine.constants';
import { BROWSER_SHOT_SIDE_MAX, BROWSER_SHOT_TOOL, BROWSER_TAKEOVER_CONTINUE, BROWSER_TAKEOVER_TIMEOUT_MS, BROWSER_TEXT_MAX, browserTakeoverDocument } from './browser.constants';
import type { BrowserToolDeps } from '../../types/browser-tool.types';
import type { Context } from '@earendil-works/chord/context';
import type { Cursor, ToolExecutionApi } from '@earendil-works/pi-durable';
import type { BrowserAction } from '@miolo/contracts';

function browserToolHost(address: string): string {
  return URL.canParse(address) ? new URL(address).host : 'The open page';
}

async function browserToolIsRoutine(api: ToolExecutionApi, context: Context, cursor?: Cursor): Promise<boolean> {
  const page = await api.commit(async (tx) => tx.scanEntries({ conversationId: api.conversationId, order: 'descending' }, 50, cursor), context);
  const input = page.items.find((entry) => entry.kind === 'pi.user' || entry.kind === ATTACHMENT_ENTRY || entry.kind === ROUTINE.message);

  if (input) {
    return input.kind === ROUTINE.message;
  }

  return page.next ? browserToolIsRoutine(api, context, page.next) : false;
}

const browserToolOwned = new Map<string, string>();

export function browserToolsExtension({ browser, dir, instanceId, botId, botName, ask, hide }: BrowserToolDeps) {
  const browserToolOwnKey = (conversationId: number) => `${instanceId}/${botId}/${conversationId}`;

  const own = {
    get: (conversationId: number) => browserToolOwned.get(browserToolOwnKey(conversationId)),
    set: (conversationId: number, tab: string) => browserToolOwned.set(browserToolOwnKey(conversationId), tab),
    delete: (conversationId: number) => browserToolOwned.delete(browserToolOwnKey(conversationId)),
  };

  const browserToolRun = async (api: ToolExecutionApi, input: BrowserAction, tab?: string) => {
    const mine = own.get(api.conversationId) ?? null;

    const { result, error } = await browser.actions.run({
      instanceId,
      botId,
      botName,
      tab: tab ?? mine,
      input,
    });

    if (result && Object.hasOwn(result, 'tab') && input.action === 'open') {
      own.set(api.conversationId, browserOpened.parse(result).tab);
    }

    if (input.action === 'close' && (tab ?? mine) === mine) {
      own.delete(api.conversationId);
    }

    const page = browserPage.safeParse(result).data;
    const shown = page ? { ...page, elements: page.elements.map(({ href: _href, ...element }) => element) } : result;

    return { output: [{ type: 'text' as const, text: error ?? JSON.stringify(shown).slice(0, BROWSER_TEXT_MAX) }] };
  };

  const open = defineTool({
    name: 'browser_open',
    description: 'Open an address in your browser, in a new tab of your own unless newTab is false. Returns the tab id; read the page afterwards with browser_read.',
    parameters: browserToolOpenParameters,
    replay: 'safe',
    execute: async (params, api) => browserToolRun(api, { action: 'open', ...browserToolOpen.parse(params) }),
  });

  const tabs = defineTool({
    name: 'browser_tabs',
    description: 'List the tabs of your space\'s browser: id, address, title, which one the owner sees and which bot is using it.',
    parameters: browserToolListParameters,
    replay: 'safe',
    execute: async (_params, api) => browserToolRun(api, { action: 'tabs' }),
  });

  const read = defineTool({
    name: 'browser_read',
    description: 'Read a page in your browser: its title, address, visible text and numbered links, buttons and fields.',
    parameters: browserToolNoneParameters,
    replay: 'safe',
    execute: async (params, api) => browserToolRun(api, { action: 'read' }, browserToolNone.parse(params).tab),
  });

  const screenshot = defineTool({
    name: BROWSER_SHOT_TOOL,
    description: 'Take a picture of what a tab of your browser shows, to see its layout, images or charts that browser_read cannot give as text. The picture is shown in the chat and kept in the space\'s Media.',
    parameters: browserToolNoneParameters,
    replay: 'safe',
    execute: async (params, api) => {
      const { tab } = browserToolNone.parse(params);

      const { result, error } = await browser.actions.run({
        instanceId,
        botId,
        botName,
        tab: tab ?? own.get(api.conversationId) ?? null,
        input: { action: 'shot' },
      });

      const shot = browserShot.safeParse(result).data;

      if (!shot) {
        return { isError: true, output: [{ type: 'text' as const, text: error ?? 'The page gave no picture; read it with browser_read instead.' }] };
      }

      const data = Buffer.from(shot.image, 'base64');
      const conversationId = String(api.conversationId);

      const attachment = await attachmentWrite({
        dir,
        conversationId,
        name: `browser-${Date.now()}.jpg`,
        mediaType: shot.mediaType,
        data,
        by: botId,
      });

      const resized = await resizeImage(data, shot.mediaType, { maxWidth: BROWSER_SHOT_SIDE_MAX, maxHeight: BROWSER_SHOT_SIDE_MAX });

      const text = JSON.stringify({
        ...attachment,
        address: shot.address,
        title: shot.title,
        path: attachmentPath(conversationId, attachment),
        width: resized?.width,
        height: resized?.height,
      });

      return {
        output: [
          { type: 'text' as const, text },
          ...(resized ? [{ type: 'image' as const, data: resized.data, mimeType: resized.mimeType }] : []),
        ],
      };
    },
  });

  const back = defineTool({
    name: 'browser_back',
    description: 'Go back to the previous page in a tab of your browser.',
    parameters: browserToolNoneParameters,
    replay: 'safe',
    execute: async (params, api) => browserToolRun(api, { action: 'back' }, browserToolNone.parse(params).tab),
  });

  const close = defineTool({
    name: 'browser_close_tab',
    description: 'Close a tab you opened once you no longer need it. Leave a tab open only when the owner should look at it, and say so. A tab of yours the owner is not looking at closes by itself after 10 minutes unused.',
    parameters: browserToolNoneParameters,
    replay: 'safe',
    execute: async (params, api) => browserToolRun(api, { action: 'close' }, browserToolNone.parse(params).tab),
  });

  const click = defineTool({
    name: 'browser_click',
    description: 'Click a link or button on the page, by its number from browser_read.',
    parameters: browserToolClickParameters,
    replay: 'unsafe',
    execute: async (params, api) => {
      const { tab, ...input } = browserToolClick.parse(params);

      return browserToolRun(api, { action: 'click', ...input }, tab);
    },
  });

  const type = defineTool({
    name: 'browser_type',
    description: 'Type text into a field on the page, by its number from browser_read. It replaces what the field held. For a list (select), pass the name of the option to choose.',
    parameters: browserToolTypeParameters,
    replay: 'unsafe',
    execute: async (params, api) => {
      const { tab, ...input } = browserToolType.parse(params);

      return browserToolRun(api, { action: 'type', ...input }, tab);
    },
  });

  const press = defineTool({
    name: 'browser_press',
    description: 'Press a key in the page, on the field that has focus (Enter submits most forms).',
    parameters: browserToolPressParameters,
    replay: 'unsafe',
    execute: async (params, api) => {
      const { tab, ...input } = browserToolPress.parse(params);

      return browserToolRun(api, { action: 'press', ...input }, tab);
    },
  });

  const browserToolHold = async (tab: string | null, isHeld: boolean) => browser.actions.run({
    instanceId,
    botId,
    botName,
    tab,
    input: { action: 'hold', isHeld },
  });

  const takeover = defineTool({
    name: 'browser_takeover',
    description: 'Hand a tab to the owner when the page needs them: a sign-in, a CAPTCHA or other check, a passkey, a payment or an account to choose. It shows them a card with the site and waits until they press Continue; then read the page again. While they hold the tab, no bot can use it.',
    parameters: browserToolTakeoverParameters,
    replay: 'safe',
    execute: async (params, api, context) => {
      const { reason, tab } = browserToolTakeover.parse(params);

      if (await browserToolIsRoutine(api, context)) {
        return { isError: true, output: [{ type: 'text' as const, text: 'This is a routine run and no one is there to take over. Do not wait: say in your report what the page needs from the owner, and stop using it.' }] };
      }

      const stored = await api.commit(async (tx) => {
        const doc = await tx.doc(browserTakeoverDocument, api.taskId);
        const chat = await botQuestionChat(tx, api.conversationId);

        doc.takeover ??= {
          id: Number(api.taskId),
          conversationId: chat,
          reason,
          status: 'pending',
          expiresAt: Date.now() + BROWSER_TAKEOVER_TIMEOUT_MS,
        };

        return { ...doc.takeover };
      }, context);

      if (stored.status === 'pending') {
        const held = await browserToolHold(tab ?? own.get(api.conversationId) ?? null, true);
        const heldTab = browserHeldTab.safeParse(held.result).data;

        if (!heldTab) {
          return { isError: true, output: [{ type: 'text' as const, text: held.error ?? 'The tab could not be handed to the owner.' }] };
        }

        let timer: ReturnType<typeof setTimeout> | undefined;

        try {
          const watch = await api.watchDoc(browserTakeoverDocument, api.taskId, context);

          ask({
            question: {
              id: stored.id,
              text: stored.reason,
              secret: null,
              kind: 'takeover',
              choices: [BROWSER_TAKEOVER_CONTINUE],
              isMultiSelect: false,
              canAlways: false,
              takeover: { tab: heldTab.tab, host: browserToolHost(heldTab.address) },
            },
            conversationId: stored.conversationId,
            cancel: async () => {
              await api.commit(async (tx) => {
                const doc = await tx.doc(browserTakeoverDocument, api.taskId);

                if (doc.takeover?.status === 'pending') {
                  doc.takeover = { ...doc.takeover, status: 'cancelled' };
                }
              }, BACKGROUND_CONTEXT);
            },
          });

          try {
            await awaitWithContext(new Promise<void>((resolve) => {
              timer = setTimeout(resolve, Math.max(0, stored.expiresAt - Date.now()));

              if (watch?.value.takeover?.status !== 'pending') {
                resolve();
              }

              watch?.start(async (call) => {
                if (call.kind !== 'value' || call.value.takeover?.status !== 'pending') {
                  resolve();
                }
              });
            }), context);
          } finally {
            await watch?.stop();
          }
        } finally {
          clearTimeout(timer);
          hide(stored.id);
          await browserToolHold(heldTab.tab, false);
        }
      }

      return api.commit(async (tx) => {
        const doc = await tx.doc(browserTakeoverDocument, api.taskId);

        if (doc.takeover?.status === 'pending') {
          doc.takeover = { ...doc.takeover, status: 'expired' };
        }

        return match(doc.takeover?.status)
          .with('continued', () => ({ output: [{ type: 'text' as const, text: 'The owner took over the tab and pressed Continue. Read the page again with browser_read before you go on.' }] }))
          .with('cancelled', () => ({ output: [{ type: 'text' as const, text: 'The owner cancelled the takeover without using the tab. Do not ask again unless they bring it up: say what the page needs, and stop using it.' }] }))
          .otherwise(() => ({ isError: true, output: [{ type: 'text' as const, text: 'The owner did not take over in time. Tell them what the page needs, and stop using it.' }] }));
      }, context);
    },
  });

  return defineExtension({ name: 'miolo.browser-tools', tools: [open, tabs, read, screenshot, back, close, click, type, press, takeover] });
}
