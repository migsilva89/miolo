import { z } from 'zod';
import { shortcutKeys } from './shortcut.types';

export const DOCK_PATH = '/dock';

export const DOCK_EVENT = 'miolo-dock';

export const DOCK_SHORTCUT = { mac: 'Control+Option+Space', other: 'Control+Alt+Space' } as const;

const dockBotKey = z.string().regex(/^[^/]+\/[^/]+$/u).max(200);

const dockColour = z.string().regex(/^#[0-9a-f]{6}$/iu, 'A colour as #rrggbb.');

const dockFields = {
  on: z.boolean(),
  screen: z.enum(['main', 'pointer']),
  edge: z.enum(['left', 'bottom', 'right', 'top']),
  size: z.number().int().min(70).max(140),
  magnify: z.boolean(),
  magnifyBy: z.number().int().min(10).max(80),
  animate: z.boolean(),
  signs: z.boolean(),
  stripColour: z.enum(['gradient', 'violet', 'amber', 'rose', 'orchid', 'sky', 'teal', 'green', 'custom', 'blend']),
  stripCustom: dockColour,
  stripFrom: dockColour,
  stripTo: dockColour,
  stripOpacity: z.number().int().min(20).max(100),
  glass: z.number().int().min(10).max(100),
  hide: z.boolean(),
  strip: z.boolean(),
  shortcut: shortcutKeys.nullable(),
  which: z.enum(['picked', 'all']),
  bots: z.array(dockBotKey).max(64),
  news: z.boolean(),
  busy: z.enum(['bar', 'off']),
  askStyle: z.enum(['light', 'pulse', 'flow']),
};

export const dockSettings = z.object({
  on: dockFields.on.default(true),
  screen: dockFields.screen.default('main'),
  edge: dockFields.edge.default('right'),
  size: dockFields.size.default(100),
  magnify: dockFields.magnify.default(true),
  magnifyBy: dockFields.magnifyBy.default(30),
  animate: dockFields.animate.default(true),
  signs: dockFields.signs.default(true),
  stripColour: dockFields.stripColour.default('gradient'),
  stripCustom: dockFields.stripCustom.default('#c6a6f5'),
  stripFrom: dockFields.stripFrom.default('#8fb8f5'),
  stripTo: dockFields.stripTo.default('#f2c28b'),
  stripOpacity: dockFields.stripOpacity.default(100),
  glass: dockFields.glass.default(86),
  hide: dockFields.hide.default(true),
  strip: dockFields.strip.default(true),
  shortcut: dockFields.shortcut.default(null).catch(null),
  which: dockFields.which.default('picked'),
  bots: dockFields.bots.optional(),
  news: dockFields.news.default(false),
  busy: dockFields.busy.default('bar'),
  askStyle: dockFields.askStyle.default('light'),
});

export const dockChange = z.object(dockFields).partial();

export type DockChange = z.infer<typeof dockChange>;

export type DockSettings = z.infer<typeof dockSettings>;

export type DockEdge = DockSettings['edge'];

export const dockMessage = z.object({
  dock: z.discriminatedUnion('do', [
    z.object({
      do: z.literal('open'),
      instanceId: z.string().max(200).optional(),
      botId: z.string().max(200).optional(),
    }),
    z.object({ do: z.literal('hide') }),
    z.object({ do: z.literal('quit') }),
    z.object({ do: z.literal('catch'), on: z.boolean() }),
    z.object({ do: z.literal('settings'), settings: dockSettings }),
  ]),
});

export type DockMessage = z.infer<typeof dockMessage>;

export const dockEvent = z.discriminatedUnion('do', [
  z.object({
    do: z.literal('open'),
    instanceId: z.string().max(200),
    botId: z.string().max(200).optional(),
  }),
  z.object({ do: z.literal('shortcut') }),
  z.object({ do: z.literal('placed'), edge: dockSettings.shape.edge.unwrap() }),
  z.object({
    do: z.literal('pointer'),
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive(),
    isInside: z.boolean(),
  }),
]);

export type DockEvent = z.infer<typeof dockEvent>;
