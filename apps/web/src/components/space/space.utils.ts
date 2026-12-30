import { BOT_NO_SPACE } from '@miolo/contracts';
import { rpc } from '../../services/rpc/rpc.client';
import { SPACE_TABS, spaceLast, spaceRecent } from '../../types/space.types';
import { chatSeenIsUnread } from '../chat/chat-seen.utils';
import type { ChatSpaces } from '../../types/chat.types';
import type * as SpaceTypes from '../../types/space.types';
import type { BotTarget, InstanceSummary } from '@miolo/contracts';
import type { ViewAskOptions } from '@miolo/module-kit';

export function spaceWindowBots(space: InstanceSummary, view: SpaceTypes.SpaceView, instances: InstanceSummary[]) {
  const isLoose = space.id === BOT_NO_SPACE;
  const bots = isLoose ? space.bots.filter((bot) => bot.id === view.botId) : space.bots;
  const bot = bots.find((candidate) => candidate.id === view.botId) ?? bots.at(0) ?? null;
  const managed = isLoose && bot ? instances.filter((other) => bot.spaces.includes(other.id)) : [];

  const isPage = view.pane === 'space';
  const botPane = view.pane === 'bot' && !(view.botPane === 'new' && isLoose) ? view.botPane ?? 'settings' : null;
  const isChatShown = bot !== null && view.isChatHidden !== true && !isPage;
  const isTerminalShown = view.isTerminal === true && !isPage && !(isLoose && !bot);
  const spaceLabel = isLoose ? 'Without a space' : space.label;
  const pane = isChatShown || view.pane ? view.pane : 'board';

  const shown = managed.find((candidate) => candidate.id === view.shownSpaceId) ?? managed.at(0) ?? null;

  const isBleed = pane !== 'board' && pane !== 'spaces';

  const isAlone = isLoose && bot === null;

  return { isAlone, isLoose, bots, bot, managed, shown, isPage, isChatShown, isTerminalShown, spaceLabel, pane, botPane, isBleed };
}

export function spaceWindowPaneClose(isLoose: boolean, isBotless: boolean, isChatShown: boolean, set: (change: Partial<SpaceTypes.SpaceView>) => void) {
  if (isLoose && isBotless) {
    return undefined;
  }

  return () => set(isChatShown ? { pane: null } : { pane: null, isChatHidden: false });
}

export function spaceWindowFocus(event: Event) {
  const content = event.currentTarget;

  if (content instanceof HTMLElement) {
    event.preventDefault();
    (content.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message"]') ?? content).focus();
  }
}

export function spaceWindowKind(space: InstanceSummary | null, view: SpaceTypes.SpaceView | null, instances: InstanceSummary[]) {
  if (!space || !view) {
    return 'wide';
  }

  const { isChatShown, pane } = spaceWindowBots(space, view, instances);

  return isChatShown && pane === null && view.isTerminal !== true ? 'chat' : 'wide';
}

const SPACE_LAST_KEY = 'miolo.spaceLast';

function spaceLastAll() {
  try {
    return spaceLast.parse(JSON.parse(localStorage.getItem(SPACE_LAST_KEY) ?? '{}'));
  } catch {
    return spaceLast.parse({});
  }
}

export function spaceAskTarget(instances: InstanceSummary[], bot: string | undefined): BotTarget | null {
  const wanted = bot?.trim().toLowerCase();

  if (!wanted) {
    return null;
  }

  const found = instances.flatMap((instance) => instance.bots.map((each) => ({ instanceId: instance.id, bot: each })))
    .find((entry) => entry.bot.id.toLowerCase() === wanted || entry.bot.name.toLowerCase() === wanted);

  return found ? { instanceId: found.instanceId, botId: found.bot.id } : null;
}

export function spaceAskOther(instances: InstanceSummary[], text: string, options: ViewAskOptions | undefined, onView: SpaceTypes.SpaceViewSet): boolean {
  const other = spaceAskTarget(instances, options?.bot);

  if (!other) {
    return false;
  }

  void rpc.bots.send({ ...other, text }).catch(() => undefined);
  onView({
    ...other,
    pane: null,
    isExpanded: false,
    isChatHidden: false,
  });

  return true;
}

export function spaceAskOwn({ instanceId, botId }: Omit<BotTarget, 'botId'> & { botId: string | null }, text: string, set: SpaceTypes.SpaceViewChange, onNew: () => void) {
  if (botId === null) {
    onNew();

    return;
  }

  void rpc.bots.send({
    instanceId,
    botId,
    text,
  }).catch(() => undefined);
  set({ botId, isChatHidden: false });
}

export function spaceLastSave(view: SpaceTypes.SpaceView) {
  if (view.instanceId !== BOT_NO_SPACE) {
    spaceRecentSave(view.instanceId);
  }

  const kept = ['board', 'web', 'artifacts', 'whiteboards', 'workflows', 'media'] as const;
  const pane = kept.find((each) => each === view.pane) ?? null;

  localStorage.setItem(SPACE_LAST_KEY, JSON.stringify({
    ...spaceLastAll(),
    [view.instanceId]: { botId: view.botId, isChatHidden: view.isChatHidden === true, pane, panes: (view.panes ?? []).filter((tab) => tab !== 'bot') },
  }));
}

export function spaceLastView(instanceId: string): SpaceTypes.SpaceView {
  const all = spaceLastAll();
  const last = Object.hasOwn(all, instanceId) ? all[instanceId] : null;

  return {
    instanceId,
    botId: last?.botId ?? null,
    pane: last ? last.pane : 'board',
    panes: last?.panes ?? [],
    isExpanded: false,
    isChatHidden: last ? last.isChatHidden : true,
  };
}

export function spaceTabOf(pane: SpaceTypes.SpacePane | null): SpaceTypes.SpaceTab | null {
  if (pane === 'media') {
    return 'artifacts';
  }

  return SPACE_TABS.find((tab) => tab === pane) ?? null;
}

export function spaceTabsOpen(view: SpaceTypes.SpaceView, pane: SpaceTypes.SpacePane | null): SpaceTypes.SpaceTab[] {
  const open = view.panes ?? [];
  const shown = spaceTabOf(pane);

  return shown === null || open.includes(shown) ? open : [...open, shown];
}

export function spaceTabOpen(view: SpaceTypes.SpaceView, pane: SpaceTypes.SpacePane | null, next: SpaceTypes.SpacePane): Partial<SpaceTypes.SpaceView> {
  const open = spaceTabsOpen(view, pane);
  const tab = spaceTabOf(next);

  return { pane: next, panes: tab === null || open.includes(tab) ? open : [...open, tab] };
}

export function spaceTabClose(
  view: SpaceTypes.SpaceView,
  pane: SpaceTypes.SpacePane | null,
  tab: SpaceTypes.SpaceTab,
  isChatShown: boolean,
): Partial<SpaceTypes.SpaceView> {
  const open = spaceTabsOpen(view, pane);
  const at = open.indexOf(tab);
  const left = open.filter((candidate) => candidate !== tab);
  const botPane = tab === 'bot' ? null : view.botPane;

  if (left.length === 0) {
    const closed = { pane: null, panes: [], botPane };

    return isChatShown ? closed : { ...closed, isChatHidden: false };
  }

  if (spaceTabOf(pane) !== tab) {
    return { panes: left, botPane };
  }

  return { panes: left, botPane, pane: left[Math.max(0, at - 1)] ?? null };
}

export function spaceTabPane(tab: SpaceTypes.SpaceTab, pane: SpaceTypes.SpacePane | null): SpaceTypes.SpacePane {
  return tab === 'artifacts' && pane === 'media' ? 'media' : tab;
}

export function spaceChatSpaces(
  { isLoose, managed, pane, shown }: { isLoose: boolean; managed: InstanceSummary[]; pane: SpaceTypes.SpaceView['pane']; shown: InstanceSummary | null },
  set: (change: Partial<SpaceTypes.SpaceView>) => void,
): ChatSpaces | undefined {
  if (!isLoose || managed.length === 0) {
    return undefined;
  }

  const shownId = pane === 'spaces' ? shown?.id ?? null : null;

  return {
    managed,
    shownId,
    onShow: (shownSpaceId) => set(shownSpaceId === shownId ? { pane: null } : { pane: 'spaces', shownSpaceId }),
  };
}

const spaceBoardRunners = new Map<string, SpaceTypes.SpaceBoardRunner>();

export function spaceBoardRunner(instanceId: string): SpaceTypes.SpaceBoardRunner {
  const known = spaceBoardRunners.get(instanceId);

  if (known) {
    return known;
  }

  const runner: SpaceTypes.SpaceBoardRunner = {
    work: null,
    run: async (tool, input, options) => (runner.work ? runner.work(tool, input, options) : { status: 'failed', reason: 'The Board is not open.' }),
    pending: [],
    calls: new Map(),
    listeners: new Set(),
    subscribe: (listener) => {
      runner.listeners.add(listener);

      return () => {
        runner.listeners.delete(listener);
      };
    },
  };

  spaceBoardRunners.set(instanceId, runner);

  return runner;
}

export function spaceBoardPending(runner: SpaceTypes.SpaceBoardRunner, change: (pending: SpaceTypes.SpaceBoardPending[]) => SpaceTypes.SpaceBoardPending[]) {
  runner.pending = change(runner.pending);

  for (const listener of runner.listeners) {
    listener();
  }
}

export function spaceBoardShown(pending: SpaceTypes.SpaceBoardPending[], at: number | null): SpaceTypes.SpaceBoardPending[] {
  return pending.filter((entry) => entry.at === null || at === null || entry.at > at);
}

export function spaceBoardWork(instanceId: string, work: SpaceTypes.SpaceBoardRunner['work']): void {
  spaceBoardRunner(instanceId).work = work;
}

function spaceIsMac() {
  return document.documentElement.dataset.platform === 'mac';
}

export function spaceSwitchable(instances: InstanceSummary[]) {
  return instances.filter((instance) => instance.enabled && instance.id !== BOT_NO_SPACE);
}

export function spaceOrdered(spaces: InstanceSummary[], order: string[] | null) {
  if (order === null) {
    return spaces;
  }

  const spaceOrderAt = ({ id }: InstanceSummary) => (order.includes(id) ? order.indexOf(id) : order.length);

  return [...spaces].sort((left, right) => spaceOrderAt(left) - spaceOrderAt(right));
}

export function spaceNavSign(instanceId: string, bots: InstanceSummary['bots'], seen: Record<string, number>): SpaceTypes.SpaceNavSign | null {
  const asking = bots.find((bot) => bot.asking);

  if (asking) {
    return { kind: 'asking', bot: asking };
  }

  const answered = bots
    .filter((bot) => !bot.busy && chatSeenIsUnread(instanceId, bot, seen))
    .sort((one, other) => (other.answeredAt ?? 0) - (one.answeredAt ?? 0))
    .at(0);

  if (answered) {
    return { kind: 'answered', bot: answered };
  }

  const working = bots.find((bot) => bot.busy);

  return working ? { kind: 'working', bot: working } : null;
}

export function spaceKeyName(digit: number) {
  return spaceIsMac() ? `⌘${digit}` : `Ctrl+${digit}`;
}

export function spaceKeyDigit(event: KeyboardEvent) {
  const isHeld = spaceIsMac() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;

  if (!isHeld || event.altKey || event.shiftKey || !/^[1-9]$/u.test(event.key)) {
    return null;
  }

  return Number(event.key);
}

const SPACE_RECENT_KEY = 'miolo.spaceRecent';

export function spaceRecentAll() {
  try {
    return spaceRecent.parse(JSON.parse(localStorage.getItem(SPACE_RECENT_KEY) ?? '[]'));
  } catch {
    return spaceRecent.parse([]);
  }
}

function spaceRecentSave(instanceId: string) {
  localStorage.setItem(SPACE_RECENT_KEY, JSON.stringify([instanceId, ...spaceRecentAll().filter((id) => id !== instanceId)].slice(0, 50)));
}

export function spaceSwitchTo(view: SpaceTypes.SpaceView | null, instanceId: string): SpaceTypes.SpaceView | null {
  if (view?.instanceId === instanceId) {
    return null;
  }

  if (view) {
    spaceLastSave(view);
  }

  return { ...spaceLastView(instanceId), isExpanded: view?.isExpanded ?? false };
}

export function spaceSwitchKeyName() {
  return spaceIsMac() ? '⌃Tab' : 'Ctrl+Tab';
}
