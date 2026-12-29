import { BOT_NEW_PERMISSION, BOT_NO_SPACE, botSettings } from '@miolo/contracts';
import { COLOR_BY_ID } from '@miolo/ui';
import { HOME_TALK, HOME_TINT_STRENGTH } from './home.constants';
import type { HomeBotsRows } from '../../types/home.types';
import type { SpaceView } from '../../types/space.types';
import type * as ContractsTypes from '@miolo/contracts';
import type { CSSProperties } from 'react';

const HOME_RING = { x: 0.34, y: 0.36 };

const HOME_EDGE = { minX: 0.05, maxX: 0.95, minY: 0.08, maxY: 0.92 };

const HOME_TOP_CLEAR_PX = 104;

const HOME_WIRE_SPEED = { 'broken': 0.45, 'busy': 0.3, 'needs-you': 0.2, 'calm': 0.08 } satisfies Record<ContractsTypes.CardLevel, number>;

export const HOME_CENTRE_RADIUS = 70;

export const HOME_LOOSE: ContractsTypes.InstanceSummary = {
  id: BOT_NO_SPACE,
  module: BOT_NO_SPACE,
  label: 'Bots without a space',
  shortLabel: null,
  enabled: true,
  parts: [],
  writes: [],
  state: { level: 'calm', reason: '' },
  place: null,
  peek: null,
  isPeekOn: false,
  folder: null,
  colour: null,
  tint: 'medium',
  isTintOn: false,
  refresh: null,
  dataAt: null,
  changedAt: null,
  bots: [],
};

export const HOME_WIRE_INSET = 0.8;

export function homeRingPlace(index: number, count: number): ContractsTypes.InstancePlace {
  const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;

  return { x: 0.5 + Math.cos(angle) * HOME_RING.x, y: 0.5 + Math.sin(angle) * HOME_RING.y };
}

export function homeClampPlace(place: ContractsTypes.InstancePlace): ContractsTypes.InstancePlace {
  return {
    x: Math.min(HOME_EDGE.maxX, Math.max(HOME_EDGE.minX, place.x)),
    y: Math.min(HOME_EDGE.maxY, Math.max(HOME_EDGE.minY, HOME_TOP_CLEAR_PX / Math.max(innerHeight, 1), place.y)),
  };
}

export function homeWireSpeed(level: ContractsTypes.CardLevel, isActive: boolean): number {
  return isActive ? 0.5 : HOME_WIRE_SPEED[level];
}

export function homeBotPane(instances: ContractsTypes.InstanceSummary[], { instanceId, botId }: ContractsTypes.BotTarget): 'spaces' | null {
  const loose = instanceId === BOT_NO_SPACE ? instances.find((instance) => instance.id === BOT_NO_SPACE) : undefined;
  const bot = loose?.bots.find((candidate) => candidate.id === botId);

  return bot?.spaces.some((spaceId) => instances.some((instance) => instance.id === spaceId)) ? 'spaces' : null;
}

export function homeNavView(
  instances: ContractsTypes.InstanceSummary[],
  { instanceId, botId }: { instanceId: string; botId: string | null },
  view: SpaceView | null,
): SpaceView {
  const isHere = view?.instanceId === instanceId && (instanceId !== BOT_NO_SPACE || view.botId === botId);

  if (view && isHere && botId !== null) {
    const isOwnPane = view.pane === 'space' || view.botPane === 'new' || view.botPane === 'trace';

    return { ...view, botId, pane: isOwnPane ? 'board' : view.pane, isChatHidden: false, entryId: undefined };
  }

  return {
    instanceId,
    botId,
    pane: botId && instanceId === BOT_NO_SPACE ? homeBotPane(instances, { instanceId, botId }) : 'board',
    isExpanded: view?.isExpanded ?? false,
    isChatHidden: botId === null,
  };
}

export function homeLayout(cards: ContractsTypes.InstanceSummary[], loose: ContractsTypes.BotSummary[]) {
  const order = [...cards.map((card) => card.id), ...loose.map((bot) => `${BOT_NO_SPACE}/${bot.id}`)];

  return { slot: new Map(order.map((key, index) => [key, index])), count: order.length };
}

export function homeNewBot(name: string, face: ContractsTypes.BotFace, extra: Pick<Partial<ContractsTypes.BotSettings>, 'instructions' | 'permission'> = {}) {
  return botSettings.parse({
    on: true,
    name,
    face,
    model: null,
    fallback: null,
    thinking: null,
    instructions: '',
    ...extra,
    permission: extra.permission ?? BOT_NEW_PERMISSION,
  });
}

export function homeMinutesLeft(resetsAt: number): number {
  return Math.max(0, Math.round((resetsAt - Date.now()) / 60_000));
}

export function homeLimitReset(resetsAt: number | null): string {
  if (resetsAt === null) {
    return 'no reset time';
  }

  const minutes = homeMinutesLeft(resetsAt);

  if (minutes < 60) {
    return `resets in ${minutes} min`;
  }

  if (minutes < 24 * 60) {
    return `resets in ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  }

  return `resets ${new Date(resetsAt).toLocaleDateString('en-GB', {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function homeBotsWhen(at: number, now: number): string {
  const date = new Date(at);
  const today = new Date(now);

  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  return now - at < 6 * 86_400_000 ? date.toLocaleDateString(undefined, { weekday: 'short' }) : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function homeBotsRows(instances: ContractsTypes.InstanceSummary[], overview: ContractsTypes.BotOverview, query: string): HomeBotsRows {
  const needle = query.trim().toLowerCase();

  const bots = overview.bots.flatMap((entry) => {
    const space = instances.find((instance) => instance.id === entry.instanceId);
    const bot = space?.bots.find((candidate) => candidate.id === entry.botId);

    return bot ? [{ ...entry, bot, space: entry.instanceId === BOT_NO_SPACE ? HOME_LOOSE.label : space?.label ?? '' }] : [];
  }).sort((left, right) => (right.lastAt ?? 0) - (left.lastAt ?? 0));

  const routines = overview.routines.flatMap((routine) => {
    const owner = bots.find((entry) => entry.instanceId === routine.instanceId && entry.botId === routine.botId);

    return owner ? [{ routine, owner }] : [];
  });

  const homeBotsIsMatch = (...words: string[]) => needle === '' || words.some((word) => word.toLowerCase().includes(needle));

  return {
    bots: bots.filter((entry) => homeBotsIsMatch(entry.bot.name, entry.space)),
    routines: routines.filter(({ routine, owner }) => homeBotsIsMatch(routine.name, owner.bot.name, owner.space)),
  };
}

export function homeBotsToday(routine: ContractsTypes.Routine, now: number): boolean {
  const day = new Date(now).toDateString();

  return [routine.nextRunAt, routine.lastRun?.startedAt ?? null].some((at) => at !== null && new Date(at).toDateString() === day);
}

export function homeSlotStyle(instance: ContractsTypes.InstanceSummary, place: ContractsTypes.InstancePlace): CSSProperties {
  const colour = instance.isTintOn ? instance.colour ?? instance.bots.at(0)?.face.color : undefined;

  // SAFETY: React passes the custom properties --space-colour and --space-tint through style; CSSProperties only lacks their names.
  return {
    left: `${place.x * 100}%`,
    top: `${place.y * 100}%`,
    '--space-colour': colour ? COLOR_BY_ID.get(colour)?.hex : undefined,
    '--space-tint': HOME_TINT_STRENGTH[instance.tint],
  } as CSSProperties;
}

export function homeTalkEase(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

export function homeTalkPath(start: { x: number; y: number }, end: { x: number; y: number }, seconds: number): string {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const swayOne = Math.sin(seconds * 0.9) * 26 + 40;
  const swayTwo = Math.sin(seconds * 0.7 + 1.8) * 26 - 30;

  return `M${start.x},${start.y} C${start.x + dx * 0.3 + nx * swayOne},${start.y + dy * 0.3 + ny * swayOne} ${start.x + dx * 0.7 + nx * swayTwo},${start.y + dy * 0.7 + ny * swayTwo} ${end.x},${end.y}`;
}

export function homeTalkLeaveAt(talk: ContractsTypes.BotTalk): number | null {
  return talk.endedAt === null ? null : Math.max(talk.endedAt, talk.startedAt + HOME_TALK.walkMs + HOME_TALK.holdMs);
}

export function homeSwitchSpaces(spaces: ContractsTypes.InstanceSummary[], recent: string[], currentId: string | null) {
  const order = currentId ? [currentId, ...recent] : recent;
  const homeSwitchPlace = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);

  return [...spaces].sort((one, other) => homeSwitchPlace(one.id) - homeSwitchPlace(other.id));
}

export function homeSwitchBots(instances: ContractsTypes.InstanceSummary[]) {
  const homeSwitchRank = (bot: ContractsTypes.BotSummary) => {
    if (bot.asking) {
      return 0;
    }

    return bot.busy ? 1 : 2;
  };

  return instances.flatMap((space) => space.bots.map((bot) => ({ space, bot })))
    .sort((one, other) => homeSwitchRank(one.bot) - homeSwitchRank(other.bot) || one.bot.name.localeCompare(other.bot.name));
}
