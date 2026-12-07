import { Errors } from '@miolo/errors';
import { ARTIFACT_BOARD_COLOUR, ARTIFACT_BOARD_INK, ARTIFACT_BOARD_SIZE, ARTIFACT_BOARD_TEXT, ARTIFACT_BOARD_TYPE } from './artifact.constants';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactBoardFromItems(items: ContractsTypes.ArtifactBoardItem[]): ContractsTypes.ArtifactBoard {
  return {
    elements: artifactBoardApply([], {
      add: items,
      change: [],
      remove: [],
    }),
    files: {},
  };
}

export function artifactBoardItems(elements: ContractsTypes.ArtifactBoardElement[]): ArtifactTypes.ArtifactBoardSeenItem[] {
  const alive = elements.filter((element) => element.isDeleted !== true);
  const labels = new Map(alive.flatMap((element) => (element.type === 'text' && element.containerId ? [[element.containerId, element.originalText ?? element.text]] : [])));

  return alive.filter((element) => !(element.type === 'text' && element.containerId)).map((element) => ({
    id: element.id,
    type: Object.entries(ARTIFACT_BOARD_TYPE).find(([, type]) => type === element.type)?.[0] ?? (element.type === 'freedraw' ? 'drawing' : element.type),
    text: artifactBoardWords(element.type === 'text' ? element.originalText ?? element.text : labels.get(element.id)),
    x: Math.round(element.x),
    y: Math.round(element.y),
    width: Math.round(element.width),
    height: Math.round(element.height),
    colour: Object.entries(ARTIFACT_BOARD_COLOUR).find(([, ink]) => ink.stroke === element.strokeColor)?.[0],
    from: element.startBinding?.elementId,
    to: element.endBinding?.elementId,
  }));
}

export function artifactBoardApply(
  elements: ContractsTypes.ArtifactBoardElement[],
  changes: ContractsTypes.ArtifactBoardChanges,
): ContractsTypes.ArtifactBoardElement[] {
  const removed = new Set(changes.remove);

  elements.filter((element) => removed.has(element.startBinding?.elementId ?? '') || removed.has(element.endBinding?.elementId ?? '')).forEach((line) => removed.add(line.id));

  const board = new Map(elements.filter((element) => !removed.has(element.id) && !removed.has(element.containerId ?? '')).map((element) => [element.id, element]));
  const moved = new Set<string>();

  changes.add.forEach((item) => {
    if (board.has(item.id)) {
      throw artifactBoardRefusal(`an item "${item.id}" is already on the board; change it, or add it with another id`);
    }

    board.set(item.id, artifactBoardNew(item));
    moved.add(item.id);
  });

  changes.change.forEach((item) => {
    const element = board.get(item.id);

    if (!element) {
      throw artifactBoardRefusal(`there is no item "${item.id}" on the board`);
    }

    board.set(item.id, artifactBoardChanged(element, item));

    if (item.text !== undefined && element.type !== 'text') {
      artifactBoardLabel(board, item.id, item.text);
    }

    moved.add(item.id);
  });

  changes.add.filter((item) => item.text && item.type !== 'text').forEach((item) => artifactBoardLabel(board, item.id, item.text ?? ''));
  [...board.values()].filter((line) => moved.has(line.id) && artifactBoardIsLine(line)).forEach((line) => {
    const ends = [line.startBinding?.elementId ?? '', line.endBinding?.elementId ?? ''];

    ends.filter((end) => !board.has(end)).forEach((end) => {
      throw artifactBoardRefusal(`there is no item "${end}" for the ${line.type} "${line.id}" to join`);
    });
  });
  artifactBoardReroute(board, moved);
  artifactBoardLinks(board);

  return [...board.values()];
}

function artifactBoardChanged(
  element: ContractsTypes.ArtifactBoardElement,
  item: ContractsTypes.ArtifactBoardChanges['change'][number],
): ContractsTypes.ArtifactBoardElement {
  const ink = item.colour ? ARTIFACT_BOARD_COLOUR[item.colour] : null;
  const isFilled = element.type !== 'text' && !artifactBoardIsLine(element);
  const isText = element.type === 'text' && item.text !== undefined;

  return artifactBoardBump({
    ...element,
    x: item.x ?? element.x,
    y: item.y ?? element.y,
    width: item.width ?? element.width,
    height: item.height ?? element.height,
    strokeColor: ink?.stroke ?? element.strokeColor,
    backgroundColor: ink && isFilled ? ink.fill : element.backgroundColor,
    startBinding: item.from ? artifactBoardBinding(item.from) : element.startBinding,
    endBinding: item.to ? artifactBoardBinding(item.to) : element.endBinding,
    text: isText ? item.text : element.text,
    originalText: isText ? item.text : element.originalText,
  });
}

function artifactBoardNew(item: ContractsTypes.ArtifactBoardItem): ContractsTypes.ArtifactBoardElement {
  const size = ARTIFACT_BOARD_SIZE[item.type];
  const ink = item.colour ? ARTIFACT_BOARD_COLOUR[item.colour] : ARTIFACT_BOARD_INK;
  const isLine = item.type === 'arrow' || item.type === 'line';

  if (isLine && (!item.from || !item.to)) {
    throw artifactBoardRefusal(`the ${item.type} "${item.id}" needs from and to, the ids of the items it joins`);
  }

  const fits = artifactBoardFit(item);

  const base = artifactBoardBase(item.id, ARTIFACT_BOARD_TYPE[item.type], {
    x: item.x ?? 0,
    y: item.y ?? 0,
    width: item.width ?? Math.max(size.width, fits.width),
    height: item.height ?? Math.max(size.height, fits.height),
  });

  if (item.type === 'text') {
    return {
      ...base,
      ...artifactBoardText(item.text ?? ''),
      strokeColor: ink.stroke,
      containerId: null,
      textAlign: 'left',
      verticalAlign: 'top',
    };
  }

  if (isLine) {
    return {
      ...base,
      strokeColor: item.colour ? ink.stroke : ARTIFACT_BOARD_INK.line,
      roundness: { type: 2 },
      points: [[0, 0], [1, 0]],
      startBinding: artifactBoardBinding(item.from ?? ''),
      endBinding: artifactBoardBinding(item.to ?? ''),
      startArrowhead: null,
      endArrowhead: item.type === 'arrow' ? 'arrow' : null,
      elbowed: false,
    };
  }

  return {
    ...base,
    strokeColor: ink.stroke,
    backgroundColor: ink.fill,
    roundness: item.type === 'box' ? { type: 3 } : null,
  };
}

function artifactBoardFit(item: ContractsTypes.ArtifactBoardItem) {
  if (!item.text || item.type === 'text' || item.type === 'arrow' || item.type === 'line') {
    return { width: 0, height: 0 };
  }

  const text = artifactBoardText(item.text);
  const roomy = item.type === 'box' ? 1 : ARTIFACT_BOARD_TEXT.roomy;

  return { width: (text.width + ARTIFACT_BOARD_TEXT.padding) * roomy, height: (text.height + ARTIFACT_BOARD_TEXT.padding) * roomy };
}

function artifactBoardBase(
  id: string,
  type: string,
  box: Pick<ContractsTypes.ArtifactBoardElement, 'x' | 'y' | 'width' | 'height'>,
): ContractsTypes.ArtifactBoardElement {
  return artifactBoardBump({
    id,
    type,
    ...box,
    angle: 0,
    strokeColor: ARTIFACT_BOARD_INK.stroke,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: artifactBoardSeed(),
    version: 0,
    isDeleted: false,
    boundElements: [],
    link: null,
    locked: false,
  });
}

function artifactBoardText(text: string) {
  const lines = text.split('\n');

  return {
    text,
    originalText: text,
    fontSize: ARTIFACT_BOARD_TEXT.size,
    fontFamily: ARTIFACT_BOARD_TEXT.family,
    lineHeight: ARTIFACT_BOARD_TEXT.lineHeight,
    autoResize: true,
    width: Math.max(...lines.map((line) => line.length)) * ARTIFACT_BOARD_TEXT.size * ARTIFACT_BOARD_TEXT.widthPerChar,
    height: lines.length * ARTIFACT_BOARD_TEXT.size * ARTIFACT_BOARD_TEXT.lineHeight,
  };
}

function artifactBoardLabel(board: Map<string, ContractsTypes.ArtifactBoardElement>, containerId: string, text: string) {
  const container = board.get(containerId);
  const existing = [...board.values()].find((element) => element.type === 'text' && element.containerId === containerId);

  if (!container) {
    return;
  }

  if (!text) {
    board.delete(existing?.id ?? '');

    return;
  }

  const id = existing?.id ?? `${containerId}-text`;

  const label = {
    ...(existing ?? artifactBoardBase(id, 'text', {
      x: container.x,
      y: container.y,
      width: container.width,
      height: container.height,
    })),
    ...artifactBoardText(text),
    strokeColor: ARTIFACT_BOARD_INK.stroke,
    containerId,
    textAlign: 'center',
    verticalAlign: 'middle',
  };

  board.set(id, artifactBoardCentre(artifactBoardBump(label), container));
}

function artifactBoardReroute(board: Map<string, ContractsTypes.ArtifactBoardElement>, moved: Set<string>) {
  [...board.values()].filter(artifactBoardIsLine).forEach((line) => {
    const from = board.get(line.startBinding?.elementId ?? '');
    const to = board.get(line.endBinding?.elementId ?? '');

    if (from && to && (moved.has(line.id) || moved.has(from.id) || moved.has(to.id))) {
      board.set(line.id, artifactBoardRoute(line, from, to));
      moved.add(line.id);
    }
  });

  [...board.values()].forEach((text) => {
    const container = board.get(text.containerId ?? '');

    if (container && moved.has(container.id)) {
      board.set(text.id, artifactBoardCentre(text, container));
    }
  });
}

function artifactBoardCentre(text: ContractsTypes.ArtifactBoardElement, container: ContractsTypes.ArtifactBoardElement): ContractsTypes.ArtifactBoardElement {
  if (artifactBoardIsLine(container)) {
    const [endX, endY] = container.points?.at(-1) ?? [0, 0];

    return {
      ...text,
      x: container.x + (endX / 2) - (text.width / 2),
      y: container.y + (endY / 2) - (text.height / 2),
    };
  }

  return {
    ...text,
    x: container.x + ((container.width - text.width) / 2),
    y: container.y + ((container.height - text.height) / 2),
  };
}

function artifactBoardRoute(
  line: ContractsTypes.ArtifactBoardElement,
  from: ContractsTypes.ArtifactBoardElement,
  to: ContractsTypes.ArtifactBoardElement,
): ContractsTypes.ArtifactBoardElement {
  const start = artifactBoardEdge(from, to);
  const end = artifactBoardEdge(to, from);
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  return artifactBoardBump({
    ...line,
    x: start.x,
    y: start.y,
    width: Math.abs(dx),
    height: Math.abs(dy),
    points: [[0, 0], [dx, dy]],
  });
}

function artifactBoardEdge(from: ContractsTypes.ArtifactBoardElement, towards: ContractsTypes.ArtifactBoardElement) {
  const centre = { x: from.x + (from.width / 2), y: from.y + (from.height / 2) };
  const dx = towards.x + (towards.width / 2) - centre.x;
  const dy = towards.y + (towards.height / 2) - centre.y;
  const reachX = dx === 0 ? Infinity : ((from.width / 2) + ARTIFACT_BOARD_TEXT.gap) / Math.abs(dx);
  const reachY = dy === 0 ? Infinity : ((from.height / 2) + ARTIFACT_BOARD_TEXT.gap) / Math.abs(dy);
  const reach = Math.min(reachX, reachY, 1);

  return { x: centre.x + (dx * (Number.isFinite(reach) ? reach : 0)), y: centre.y + (dy * (Number.isFinite(reach) ? reach : 0)) };
}

function artifactBoardLinks(board: Map<string, ContractsTypes.ArtifactBoardElement>) {
  const bound = new Map<string, { id: string; type: string }[]>();

  const artifactBoardBind = (target: string | null | undefined, entry: { id: string; type: string }) => {
    if (target) {
      bound.set(target, [...(bound.get(target) ?? []), entry]);
    }
  };

  board.forEach((element) => {
    if (element.type === 'text') {
      artifactBoardBind(element.containerId, { id: element.id, type: 'text' });
    }

    if (artifactBoardIsLine(element)) {
      artifactBoardBind(element.startBinding?.elementId, { id: element.id, type: 'arrow' });
      artifactBoardBind(element.endBinding?.elementId, { id: element.id, type: 'arrow' });
    }
  });

  board.forEach((element, id) => {
    board.set(id, { ...element, boundElements: bound.get(id) ?? [] });
  });
}

function artifactBoardWords(text: string | undefined): string | undefined {
  return text === '' ? undefined : text;
}

function artifactBoardIsLine(element: ContractsTypes.ArtifactBoardElement): boolean {
  return element.type === 'arrow' || element.type === 'line';
}

function artifactBoardBinding(elementId: string) {
  return { elementId, focus: 0, gap: ARTIFACT_BOARD_TEXT.gap };
}

function artifactBoardBump(element: ContractsTypes.ArtifactBoardElement): ContractsTypes.ArtifactBoardElement {
  return {
    ...element,
    version: element.version + 1,
    versionNonce: artifactBoardSeed(),
    updated: Date.now(),
  };
}

function artifactBoardSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

function artifactBoardRefusal(problem: string) {
  const message = `The whiteboard change was not made: ${problem}.`;

  return new Errors.VALIDATION_ERROR({ internal: message, fields: { board: { message } } });
}
