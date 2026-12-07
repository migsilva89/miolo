import { COLOR_BY_ID } from '@miolo/ui';
import { AREAS } from './hub/BrainScene';
import type * as BrainTypes from '../../types/brain.types';
import type * as ContractsTypes from '@miolo/contracts';

const BRAIN_SPACE_AREAS = ['amber', 'mint', 'sky', 'lilac', 'rose'];

const BRAIN_TONE_COLOURS = {
  teal: '#86d9cc',
  sky: '#8fb8f5',
  violet: '#b9a3f5',
  orchid: '#e6a6ec',
  rose: '#f29a9a',
  amber: '#f2c28b',
  green: '#8fe0b4',
} satisfies Record<ContractsTypes.BrainTone, string>;

const BRAIN_GROUP_COLOURS = Object.values(BRAIN_TONE_COLOURS);

const BRAIN_SPACE_STRANDS = 5;

const BRAIN_BOT_STRANDS = 2;

const BRAIN_KIND_SCALE = {
  card: 1.6,
  bot: 1.8,
  routine: 1.2,
  file: 1,
  note: 1,
  memory: 1,
  bookmark: 0.9,
} satisfies Record<ContractsTypes.BrainPointKind, number>;

function brainBotOf(point: ContractsTypes.BrainPoint): string | null {
  return point.kind === 'bot' || point.kind === 'note' || point.kind === 'file' ? point.id.split('/')[1] ?? null : null;
}

function brainStrands(
  points: ContractsTypes.BrainPoint[],
  degree: Map<string, number>,
  colour: string,
  botColours: Map<string, string>,
): BrainTypes.BrainStrand[] {
  const brainByLinks = (a: ContractsTypes.BrainPoint, b: ContractsTypes.BrainPoint) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0);
  const own = points.filter((point) => brainBotOf(point) === null);

  const space = [
    ...own.filter((point) => point.kind === 'card'),
    ...own.filter((point) => point.kind !== 'card').sort(brainByLinks).slice(0, BRAIN_SPACE_STRANDS),
  ].map((point) => ({ pointId: point.id, botId: null, colour }));

  const bots = points.filter((point) => point.kind === 'bot').flatMap((bot) => {
    const botId = brainBotOf(bot);
    const kept = points.filter((point) => point.kind !== 'bot' && brainBotOf(point) === botId).sort(brainByLinks).slice(0, BRAIN_BOT_STRANDS);

    return [bot, ...kept].map((point) => ({ pointId: point.id, botId, colour: botColours.get(botId ?? '') ?? colour }));
  });

  return [...space, ...bots];
}

export function brainView(graph: ContractsTypes.BrainGraph, instances: ContractsTypes.InstanceSummary[]): BrainTypes.BrainView {
  const degree = new Map<string, number>();
  const sizes = new Map<string, number>();

  graph.links.forEach(({ source, target }) => {
    degree.set(source, (degree.get(source) ?? 0) + 1);
    degree.set(target, (degree.get(target) ?? 0) + 1);
  });
  graph.points.forEach(({ source }) => sizes.set(source, (sizes.get(source) ?? 0) + 1));

  const sources = [...sizes.keys()].sort((a, b) => (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0));
  const areaOf = new Map(sources.map((source, index) => [source, BRAIN_SPACE_AREAS[index % BRAIN_SPACE_AREAS.length] ?? 'amber']));
  const brainColourOf = (source: string) => AREAS[areaOf.get(source) ?? 'amber'].color;
  const botColours = new Map(instances.flatMap((instance) => instance.bots.map((bot) => [`${instance.id}/${bot.id}`, COLOR_BY_ID.get(bot.face.color)?.hex ?? brainColourOf(instance.id)])));

  const spaces = Object.fromEntries(sources.map((source): [string, BrainTypes.BrainSpace] => {
    const own = new Map(instances.find((instance) => instance.id === source)?.bots.map((bot) => [bot.id, botColours.get(`${source}/${bot.id}`) ?? '']) ?? []);

    return [source, {
      colour: brainColourOf(source),
      strands: brainStrands(graph.points.filter((point) => point.source === source), degree, brainColourOf(source), own),
    }];
  }));

  const labelOf = new Map(instances.map((instance) => [instance.id, instance.label]));

  const brainPointColour = (point: ContractsTypes.BrainPoint) => {
    const botId = brainBotOf(point);

    if (point.tone) {
      return BRAIN_TONE_COLOURS[point.tone];
    }

    if (botId !== null) {
      return botColours.get(`${point.source}/${botId}`) ?? brainColourOf(point.source);
    }

    if (point.kind !== 'memory' || point.group === labelOf.get(point.source)) {
      return brainColourOf(point.source);
    }

    const hash = Array.from({ length: point.group.length }, (_, index) => point.group.charCodeAt(index)).reduce((sum, code) => (sum * 31 + code) % 997, 7);

    return BRAIN_GROUP_COLOURS[hash % BRAIN_GROUP_COLOURS.length] ?? brainColourOf(point.source);
  };

  const colours = new Map(graph.points.map((point) => [point.id, graph.look.colours[point.group] ?? brainPointColour(point)]));
  const groups = new Map<string, BrainTypes.BrainGroup>();

  for (const point of graph.points) {
    const found = groups.get(point.group);

    groups.set(point.group, found ? { ...found, count: found.count + 1 } : { name: point.group, colour: colours.get(point.id) ?? '', count: 1 });
  }

  return {
    graph,
    spaces,
    groups: [...groups.values()].sort((left, right) => right.count - left.count),
    notes: graph.points.map((point) => ({
      id: point.id,
      area: areaOf.get(point.source) ?? 'amber',
      type: point.kind,
      date: '',
      open: false,
      body: point.excerpt,
      title: point.label,
      scale: BRAIN_KIND_SCALE[point.kind],
      color: colours.get(point.id),
    })),
  };
}
