import { z } from 'zod';
import { instanceTarget } from './instance.types';

export const ARTIFACT = {
  listLimit: 100,
  versionsKept: 10,
  specBytesMax: 200_000,
  boardBytesMax: 2_000_000,
  boardElementsMax: 5_000,
  boardItemsMax: 300,
  pictureBytesMax: 4_000_000,
  titleMax: 120,
  depthMax: 32,
  emojiDefault: '📊',
  boardTitle: 'Untitled whiteboard',
  boardEmoji: '✏️',
} as const;

const artifactLink = z.url({ protocol: /^https?$/ });
const artifactImage = z.union([artifactLink, z.string().regex(/^data:image\/(?:png|jpeg|gif|webp|svg\+xml);base64,/u)]);
const artifactCell = z.union([z.string(), z.number(), z.null()]);
const artifactTone = z.enum(['teal', 'sky', 'violet', 'orchid', 'rose', 'amber', 'green']);
const artifactIcon = z.string().min(1).max(4);
const artifactSentiment = z.enum(['good', 'bad', 'neutral']);

const artifactSeries = z.array(z.object({
  key: z.string(),
  label: z.string(),
  tone: artifactTone.optional(),
})).min(1).max(4);

const artifactChartHeader = {
  title: z.string().optional(),
  value: z.string().optional(),
  change: z.string().optional(),
  caption: z.string().optional(),
};

export const artifactComponents = {
  Stack: {
    props: z.object({
      direction: z.enum(['vertical', 'horizontal']).optional(),
      gap: z.enum(['sm', 'md', 'lg']).optional(),
    }),
    description: 'Lays out its children in a column (default) or a row.',
  },
  Grid: {
    props: z.object({ columns: z.enum(['1', '2', '3', '4']).optional() }),
    description: 'Lays out its children in equal columns that stack on narrow screens.',
  },
  Card: {
    props: z.object({
      title: z.string().optional(),
      description: z.string().optional(),
      tone: artifactTone.optional(),
      icon: artifactIcon.optional(),
    }),
    description: 'An outlined group with an optional title and description around its children. A tone marks it with an accent and colours its icon tile; icon is an emoji or one to four letters.',
  },
  Section: {
    props: z.object({
      title: z.string(),
      open: z.boolean().optional(),
    }),
    description: 'A titled part of the page that opens and closes; its children are inside.',
  },
  Tabs: {
    props: z.object({ tabs: z.array(z.string()).min(2).max(4) }),
    description: 'Tabs: one child per tab label, in the same order.',
  },
  Separator: {
    props: z.object({}),
    description: 'A thin divider between sections.',
  },
  Heading: {
    props: z.object({
      text: z.string(),
      level: z.enum(['1', '2', '3']).optional(),
    }),
    description: 'A heading. Level 1 is the page title.',
  },
  Text: {
    props: z.object({
      text: z.string(),
      variant: z.enum(['default', 'muted']).optional(),
    }),
    description: 'A paragraph of plain text.',
  },
  Markdown: {
    props: z.object({ text: z.string().max(20_000) }),
    description: 'Rich text in Markdown: paragraphs, lists, links, small tables and code fences.',
  },
  Badge: {
    props: z.object({
      text: z.string(),
      variant: z.enum(['secondary', 'outline', 'destructive']).optional(),
      tone: artifactTone.optional(),
    }),
    description: 'A small label for a state or kind, such as "Paid", "Late" or "PR". A tone tints it in that colour, for a kind of thing or an account.',
  },
  Alert: {
    props: z.object({
      title: z.string(),
      description: z.string().optional(),
      variant: z.enum(['default', 'warning', 'destructive']).optional(),
    }),
    description: 'A short notice with a title. Use warning for something to watch and destructive only for errors.',
  },
  KeyValue: {
    props: z.object({
      items: z.array(z.object({ label: z.string(), value: z.union([z.string(), z.number()]) })).max(50),
    }),
    description: 'Label and value rows, like a details panel.',
  },
  List: {
    props: z.object({
      items: z.array(z.object({
        title: z.string(),
        description: z.string().optional(),
        meta: z.string().optional(),
        url: artifactLink.optional(),
        icon: artifactIcon.optional(),
        tone: artifactTone.optional(),
        tag: z.string().optional(),
        tagTone: artifactTone.optional(),
      })).max(200),
    }),
    description: 'Rows with a title, an optional description, a short meta text on the right and an optional link. Each row can start with an icon tile (an emoji or one to four letters) in its tone, and carry a coloured tag (tag, tagTone) such as "CI passing" in green.',
  },
  Status: {
    props: z.object({
      label: z.string(),
      state: z.enum(['default', 'success', 'warning', 'destructive']),
      description: z.string().optional(),
    }),
    description: 'A state with a dot: default (neutral), success (good), warning (waiting) or destructive (broken).',
  },
  Stat: {
    props: z.object({
      label: z.string(),
      value: z.union([z.string(), z.number()]),
      change: z.string().optional(),
      trend: z.enum(['up', 'down', 'flat']).optional(),
      sentiment: artifactSentiment.optional(),
      hint: z.string().optional(),
      tone: artifactTone.optional(),
      icon: artifactIcon.optional(),
    }),
    description: 'One key number with its label, an optional change such as "+3%" and its trend, and an icon tile in its tone. sentiment says whether the change is good or bad news for this number (more failures is bad, more stars is good); it colours the change green or rose.',
  },
  Metric: {
    props: z.object({
      label: z.string(),
      value: z.union([z.string(), z.number()]),
      prefix: z.string().optional(),
      suffix: z.string().optional(),
      change: z.string().optional(),
      sentiment: artifactSentiment.optional(),
      context: z.string().optional(),
      tone: artifactTone.optional(),
      icon: artifactIcon.optional(),
    }),
    description: 'A card for one headline number: label, value, optional prefix or suffix, a signed change such as "+18%", a context line, and an icon tile in its tone. sentiment says whether the change is good or bad news for this number; it colours the change green or rose.',
  },
  Progress: {
    props: z.object({
      label: z.string(),
      value: z.number().min(0).max(100),
      hint: z.string().optional(),
    }),
    description: 'A labelled progress bar from 0 to 100.',
  },
  Gauge: {
    props: z.object({
      value: z.number(),
      max: z.number().positive().optional(),
      unit: z.string().optional(),
      status: z.string().optional(),
      label: z.string(),
      description: z.string().optional(),
      tone: z.enum(['default', 'success', 'destructive']).optional(),
    }),
    description: 'One value against a range, such as a health score or a quota, as an arc with the value, unit, status word, label and description. Tone colours it.',
  },
  UsageMeter: {
    props: z.object({
      title: z.string(),
      used: z.number().nonnegative(),
      total: z.number().positive(),
      unit: z.string().optional(),
      parts: z.array(z.object({ label: z.string(), value: z.number().nonnegative() })).min(1).max(6),
      caption: z.string().optional(),
    }),
    description: 'A quota split into up to six parts, such as a budget by category: used of total with a unit, a segmented bar and a legend.',
  },
  LineChart: {
    props: z.object({
      data: z.array(z.record(z.string(), artifactCell)).max(500),
      x: z.string(),
      series: artifactSeries,
      ...artifactChartHeader,
    }),
    description: 'A line chart of one to four series over the x axis; give each series the tone of the account or thing it follows. Optional title, value, change and caption head it.',
  },
  BarChart: {
    props: z.object({
      data: z.array(z.record(z.string(), artifactCell)).max(500),
      x: z.string(),
      series: artifactSeries,
      average: z.boolean().optional(),
      unit: z.string().optional(),
      ...artifactChartHeader,
    }),
    description: 'A bar chart of one to four series over the x axis. Optional average line, unit, title, value, change and caption.',
  },
  PieChart: {
    props: z.object({
      data: z.array(z.object({
        label: z.string(),
        value: z.number().nonnegative(),
        tone: artifactTone.optional(),
      })).min(1).max(6),
      title: z.string().optional(),
      centerLabel: z.string().optional(),
      caption: z.string().optional(),
    }),
    description: 'A donut chart of up to six parts of a whole, with the total in the centre and a legend of values and percentages. Optional title, centerLabel and caption.',
  },
  Sparkline: {
    props: z.object({
      data: z.array(z.number()).min(2).max(200),
      label: z.string().optional(),
      value: z.string().optional(),
      change: z.string().optional(),
    }),
    description: 'A compact trend line of 2 to 200 numbers, with an optional label, current value and change.',
  },
  Heatmap: {
    props: z.object({
      days: z.array(z.object({ date: z.iso.date(), value: z.number().nonnegative() })).max(400),
      title: z.string().optional(),
      caption: z.string().optional(),
    }),
    description: 'A daily activity grid over weeks or months: one value per YYYY-MM-DD day.',
  },
  Table: {
    props: z.object({
      columns: z.array(z.object({
        key: z.string(),
        label: z.string(),
        align: z.enum(['left', 'right']).optional(),
      })).min(1).max(12),
      rows: z.array(z.record(z.string(), artifactCell)).max(500),
    }),
    description: 'A table. Each row maps column keys to text or numbers.',
  },
  Mermaid: {
    props: z.object({
      code: z.string().min(1).max(20_000),
      caption: z.string().optional(),
    }),
    description: 'A diagram written in Mermaid (flowchart, sequence, class, state, entity-relationship, timeline, mindmap…), drawn in the app\'s colours. Do not set colours or a theme in the code.',
  },
  Checklist: {
    props: z.object({
      items: z.array(z.object({
        title: z.string(),
        description: z.string().optional(),
        done: z.boolean(),
      })).max(200),
    }),
    description: 'Tasks the owner ticks. Bind items with $bindState at /tasks so ticks are saved.',
  },
  Toggle: {
    props: z.object({
      label: z.string(),
      description: z.string().optional(),
      checked: z.boolean(),
    }),
    description: 'An on/off switch with a label. Bind checked with $bindState at /path so it is saved.',
  },
  Select: {
    props: z.object({
      label: z.string(),
      options: z.array(z.object({ value: z.string(), label: z.string() })).min(2).max(20),
      value: z.string(),
    }),
    description: 'A dropdown to pick one option. Bind value with $bindState at /path so it is saved.',
  },
  Notes: {
    props: z.object({
      label: z.string().optional(),
      placeholder: z.string().optional(),
      value: z.string().max(5000),
    }),
    description: 'A text box the owner writes in. Bind value with $bindState at /path so it is saved.',
  },
  LinkButton: {
    props: z.object({ label: z.string(), url: artifactLink }),
    description: 'A button that opens a web link in the space\'s browser.',
  },
  Image: {
    props: z.object({
      url: artifactImage,
      alt: z.string(),
      caption: z.string().optional(),
    }),
    description: 'An image from a web link or a data URL, with alt text and an optional caption.',
  },
} as const;

export type ArtifactBlockName = keyof typeof artifactComponents;

const artifactTitle = z.string().trim().min(1).max(ARTIFACT.titleMax);
const artifactEmoji = z.string().trim().min(1).max(16).describe('One emoji for what the artifact is, such as 📈 for a chart or 🗓️ for a plan.');
export const artifactState = z.record(z.string(), z.json());

const artifactBlocksSpec = z.object({
  root: z.string().min(1),
  elements: z.record(z.string().min(1), z.object({
    type: z.string().min(1),
    props: z.record(z.string(), z.json()).default({}),
    children: z.array(z.string()).default([]),
  })),
  state: artifactState.default({}),
}).strict();

const artifactHtmlSpec = z.object({
  html: z.string().trim().min(1).max(ARTIFACT.specBytesMax),
  state: artifactState.default({}),
}).strict();

const artifactBoardBinding = z.looseObject({ elementId: z.string() });

export const artifactBoardElement = z.looseObject({
  id: z.string().min(1),
  type: z.string().min(1),
  x: z.number().catch(0),
  y: z.number().catch(0),
  width: z.number().catch(0),
  height: z.number().catch(0),
  version: z.number().catch(0),
  isDeleted: z.boolean().optional(),
  text: z.string().optional(),
  originalText: z.string().optional(),
  containerId: z.string().nullish(),
  strokeColor: z.string().optional(),
  backgroundColor: z.string().optional(),
  points: z.array(z.tuple([z.number(), z.number()])).optional(),
  startBinding: artifactBoardBinding.nullish(),
  endBinding: artifactBoardBinding.nullish(),
});

export const artifactBoard = z.object({
  elements: z.array(artifactBoardElement).max(ARTIFACT.boardElementsMax),
  files: z.record(z.string(), z.json()).default({}),
});

const artifactBoardSpec = z.object({
  whiteboard: artifactBoard,
  state: artifactState.default({}),
}).strict();

export const artifactSpec = z.union([artifactBlocksSpec, artifactHtmlSpec, artifactBoardSpec]);

export const ARTIFACT_BOARD_COLOURS = ['teal', 'amber', 'violet', 'rose', 'sky', 'green', 'grey'] as const;

export const artifactBoardItem = z.object({
  id: z.string().trim().min(1).max(64).describe('Your own id for the item, unique on the board; arrows name it in from and to.'),
  type: z.enum(['box', 'ellipse', 'diamond', 'text', 'arrow', 'line']),
  text: z.string().max(500).optional().describe('The words inside a box, ellipse or diamond, on an arrow, or of a text.'),
  x: z.number().optional().describe('Left edge, in board pixels; ignored for arrows and lines, which run between from and to.'),
  y: z.number().optional().describe('Top edge, in board pixels.'),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  colour: z.enum(ARTIFACT_BOARD_COLOURS).optional(),
  from: z.string().optional().describe('For an arrow or line: the id of the item it starts at.'),
  to: z.string().optional().describe('For an arrow or line: the id of the item it ends at.'),
}).strict();

const artifactBoardItemsSpec = z.object({
  items: z.array(artifactBoardItem).min(1).max(ARTIFACT.boardItemsMax).describe('A whiteboard: items the owner can move, write and draw on.'),
}).strict();

export const artifactBotSpec = z.union([artifactBlocksSpec, artifactHtmlSpec, artifactBoardItemsSpec]);

export const artifactBoardChanges = z.object({
  add: z.array(artifactBoardItem).max(ARTIFACT.boardItemsMax).default([]),
  change: z.array(artifactBoardItem.omit({ type: true }).partial().extend({ id: z.string().min(1) })).max(ARTIFACT.boardItemsMax).default([]),
  remove: z.array(z.string().min(1)).max(ARTIFACT.boardItemsMax).default([]),
}).strict();

export const artifactSummary = z.object({
  id: z.uuid(),
  title: artifactTitle,
  emoji: artifactEmoji,
  kind: z.enum(['blocks', 'html', 'whiteboard']),
  version: z.number().int().positive(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  createdBy: z.string(),
  updatedBy: z.string(),
});

export const artifact = artifactSummary.extend({ spec: artifactSpec });
export const artifactList = z.array(artifactSummary);

export const artifactVersion = z.object({
  version: z.number().int().positive(),
  title: artifactTitle,
  createdAt: z.number().int(),
  by: z.string(),
});

export const artifactVersionList = z.array(artifactVersion);

export const artifactTarget = instanceTarget.extend({ artifactId: z.uuid() });
export const artifactGetInput = artifactTarget.extend({ version: z.number().int().positive().optional() });
export const artifactRenameInput = artifactTarget.extend({ title: artifactTitle });
export const artifactRestoreInput = artifactTarget.extend({ version: z.number().int().positive(), fromVersion: z.number().int().positive() });
export const artifactSaveStateInput = artifactTarget.extend({ version: z.number().int().positive(), state: artifactState });
export const artifactPicture = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/u).max(ARTIFACT.pictureBytesMax);

export const artifactSaveBoardInput = artifactTarget.extend({
  version: z.number().int().positive(),
  whiteboard: artifactBoard,
  picture: artifactPicture,
});

export const artifactNewBoardInput = instanceTarget.extend({ title: artifactTitle.optional() });
export const artifactSavePictureInput = artifactTarget.extend({ version: z.number().int().positive(), picture: artifactPicture });
export const artifactChangeResult = z.void();

export const artifactImageSaved = z.object({ path: z.string() });

export const artifactCreateFields = z.object({
  title: artifactTitle,
  emoji: artifactEmoji.optional(),
  spec: artifactBotSpec,
});

export const artifactUpdateFields = z.object({
  artifactId: z.uuid(),
  version: z.number().int().positive().describe('The version you read last; a newer one means someone changed it, so read it again.'),
  title: artifactTitle.optional(),
  emoji: artifactEmoji.optional(),
  spec: artifactBotSpec.optional().describe('The whole new content. For a whiteboard, prefer board, which keeps what the owner drew.'),
  board: artifactBoardChanges.optional().describe('For a whiteboard: items to add, change (by id, only the fields given) or remove. Everything else stays as it is.'),
});

export type ArtifactSpec = z.infer<typeof artifactSpec>;
export type ArtifactBotSpec = z.infer<typeof artifactBotSpec>;
export type ArtifactBoard = z.infer<typeof artifactBoard>;
export type ArtifactBoardElement = z.infer<typeof artifactBoardElement>;
export type ArtifactBoardItem = z.infer<typeof artifactBoardItem>;
export type ArtifactBoardChanges = z.infer<typeof artifactBoardChanges>;
export type ArtifactSaveBoardInput = z.infer<typeof artifactSaveBoardInput>;
export type ArtifactSavePictureInput = z.infer<typeof artifactSavePictureInput>;
export type ArtifactImageSaved = z.infer<typeof artifactImageSaved>;
export type ArtifactNewBoardInput = z.infer<typeof artifactNewBoardInput>;
export type ArtifactState = z.infer<typeof artifactState>;
export type ArtifactSummary = z.infer<typeof artifactSummary>;
export type Artifact = z.infer<typeof artifact>;
export type ArtifactVersion = z.infer<typeof artifactVersion>;
export type ArtifactTarget = z.infer<typeof artifactTarget>;
export type ArtifactGetInput = z.infer<typeof artifactGetInput>;
export type ArtifactRenameInput = z.infer<typeof artifactRenameInput>;
export type ArtifactRestoreInput = z.infer<typeof artifactRestoreInput>;
export type ArtifactSaveStateInput = z.infer<typeof artifactSaveStateInput>;
export type ArtifactCreateFields = z.infer<typeof artifactCreateFields>;
export type ArtifactUpdateFields = z.infer<typeof artifactUpdateFields>;
