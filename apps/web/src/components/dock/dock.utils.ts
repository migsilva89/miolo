import { DOCK_FIRST_BOTS, DOCK_GLASS_TODAY } from './dock.constants';
import type { DockMenuSpot, DockSeat } from '../../types/dock.types';
import type * as ContractsTypes from '@miolo/contracts';

export function dockSend(message: ContractsTypes.DockMessage) {
  void window.mioloWindow?.tell(message).catch(() => undefined);
}

export function dockEvery(instances: ContractsTypes.InstanceSummary[], routines: ContractsTypes.Routine[]): DockSeat[] {
  const failed = new Set(routines.filter((routine) => (routine.failures ?? 0) > 0 || routine.pausedReason).map((routine) => `${routine.instanceId}/${routine.botId}`));

  return instances
    .filter((instance) => instance.enabled)
    .flatMap((instance) => instance.bots.filter((bot) => bot.on).map((bot) => ({ key: `${instance.id}/${bot.id}`, instanceId: instance.id, bot })))
    .map((seat) => ({ ...seat, isFailed: failed.has(seat.key) }));
}

export function dockPicked(every: DockSeat[], settings: ContractsTypes.DockSettings): string[] {
  return settings.bots ?? every.slice(0, DOCK_FIRST_BOTS).map((seat) => seat.key);
}

export function dockSeats(every: DockSeat[], settings: ContractsTypes.DockSettings, seen: Record<string, number>): DockSeat[] {
  if (settings.which === 'all') {
    return every;
  }

  const byKey = new Map(every.map((seat) => [seat.key, seat]));
  const picked = dockPicked(every, settings);
  const shown = picked.flatMap((key) => byKey.get(key) ?? []);

  if (!settings.news) {
    return shown;
  }

  return [...shown, ...every.filter(({ key, bot }) => !picked.includes(key) && (bot.asking || (!bot.busy && (bot.answeredAt ?? 0) > (seen[key] ?? 0))))];
}

export function dockIsRow(edge: ContractsTypes.DockEdge): boolean {
  return edge === 'top' || edge === 'bottom';
}

export function dockAway(edge: ContractsTypes.DockEdge): ContractsTypes.DockEdge {
  const away = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const;

  return away[edge];
}

export function dockSpot(anchor: Element, edge: ContractsTypes.DockEdge): DockMenuSpot {
  const dock = document.querySelector('nav[aria-label="Bot dock"]')?.getBoundingClientRect();
  const { top, left } = anchor.getBoundingClientRect();

  if (!dock) {
    return { top, left };
  }

  const spots = {
    right: { top, right: innerWidth - dock.left + 8 },
    left: { top, left: dock.right + 8 },
    bottom: { left, bottom: innerHeight - dock.top + 8 },
    top: { left, top: dock.bottom + 8 },
  };

  return spots[edge];
}

export function dockLookVars(settings: ContractsTypes.DockSettings) {
  const dockTone = (name: string) => [`var(--tone-${name})`, `var(--tone-${name})`];

  const colours = {
    gradient: ['var(--tone-violet)', 'var(--tone-amber)'],
    violet: dockTone('violet'),
    amber: dockTone('amber'),
    rose: dockTone('rose'),
    orchid: dockTone('orchid'),
    sky: dockTone('sky'),
    teal: dockTone('teal'),
    green: dockTone('green'),
    custom: [settings.stripCustom, settings.stripCustom],
    blend: [settings.stripFrom, settings.stripTo],
  } satisfies Record<ContractsTypes.DockSettings['stripColour'], string[]>;

  const [from, to] = colours[settings.stripColour];

  return {
    '--dock-line-a': from,
    '--dock-line-b': to,
    '--dock-line-alpha': `${settings.stripOpacity}%`,
    '--dock-glass-scale': String(settings.glass / DOCK_GLASS_TODAY),
  };
}
