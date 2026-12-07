import { BRAIN_LOOK_DEFAULT } from '@miolo/contracts';
import type { BrainGraph } from '@miolo/contracts';

export const BRAIN_EXCERPT_LENGTH = 220;

export const BRAIN_EMPTY: BrainGraph = { points: [], links: [], look: BRAIN_LOOK_DEFAULT };

export const BRAIN_FILE_MAX_BYTES = 200_000;

export const BRAIN_SEARCH_LIMIT = 10;

export const BRAIN_GROUP_MAX = 40;

export const BRAIN_LOOSE_GROUP = 'Bots without a space';

export const BRAIN_NOTES_GROUP = 'Notes';

export const BRAIN_NOTES_TONE = 'amber';

export const BRAIN_TEXT_FILE = /\.(?:md|txt)$/iu;

export const BRAIN_SKIPPED_FOLDER = /(?:^|\/)(?:node_modules|\.[^/]*)\//u;
