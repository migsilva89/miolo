import { artifactComponents } from '@miolo/contracts';
import type { ArtifactBlockCatalog } from '../../types/artifact.types';
import type { ARTIFACT_BOARD_COLOURS, ArtifactBoardItem } from '@miolo/contracts';

export const ARTIFACT_DIR = 'artifacts';
export const ARTIFACT_RECORD = 'artifact.json';

export const ARTIFACT_BLOCKS: ArtifactBlockCatalog = Object.fromEntries(Object.entries(artifactComponents).map(([name, block]) => [
  name,
  { description: block.description, props: block.props.toJSONSchema() },
]));

export const ARTIFACT_PICTURE = 'png';

export const ARTIFACT_PICTURE_WAIT = { ms: 8000, stepMs: 400 } as const;

export const ARTIFACT_BOARD_COLOUR = {
  teal: { stroke: '#0c8599', fill: '#96f2d7' },
  amber: { stroke: '#f08c00', fill: '#ffec99' },
  violet: { stroke: '#6741d9', fill: '#d0bfff' },
  rose: { stroke: '#e03131', fill: '#ffc9c9' },
  sky: { stroke: '#1971c2', fill: '#a5d8ff' },
  green: { stroke: '#2f9e44', fill: '#b2f2bb' },
  grey: { stroke: '#495057', fill: '#e9ecef' },
} as const satisfies Record<(typeof ARTIFACT_BOARD_COLOURS)[number], { stroke: string; fill: string }>;

export const ARTIFACT_BOARD_INK = { stroke: '#1e1e1e', fill: '#f1f3f5', line: '#495057' } as const;

export const ARTIFACT_BOARD_TYPE = {
  box: 'rectangle',
  ellipse: 'ellipse',
  diamond: 'diamond',
  text: 'text',
  arrow: 'arrow',
  line: 'line',
} as const satisfies Record<ArtifactBoardItem['type'], string>;

export const ARTIFACT_BOARD_SIZE = {
  box: { width: 180, height: 70 },
  ellipse: { width: 160, height: 90 },
  diamond: { width: 170, height: 110 },
  text: { width: 160, height: 25 },
  arrow: { width: 1, height: 1 },
  line: { width: 1, height: 1 },
} as const satisfies Record<ArtifactBoardItem['type'], { width: number; height: number }>;

export const ARTIFACT_BOARD_TEXT = { size: 20, family: 5, lineHeight: 1.25, widthPerChar: 0.6, gap: 8, padding: 40, roomy: 1.45 } as const;
