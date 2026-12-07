import { dockSpring, dockSpringJump, dockSpringRests, dockSpringStep, dockSpringTune } from './dock-spring.utils';
import { DOCK_EDGE_GAP, DOCK_FACE_DELAY, DOCK_FRAME_MAX_S, DOCK_MAGNIFY, DOCK_REDUCED_MOTION, DOCK_SPRINGS, DOCK_STRIP } from './dock.constants';
import { dockIsRow } from './dock.utils';
import type * as DockTypes from '../../types/dock.types';
import type { DockEdge } from '@miolo/contracts';

function dockMotionClamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function dockMotionPart(root: HTMLElement | null, name: string) {
  return root?.querySelector<HTMLElement>(`[data-dock-part="${name}"]`) ?? null;
}

function dockMotionPush(edge: DockEdge, distance: number) {
  const sign = edge === 'right' || edge === 'bottom' ? 1 : -1;

  return dockIsRow(edge) ? `translateY(${sign * distance}px)` : `translateX(${sign * distance}px)`;
}

function dockMotionBody(dock: HTMLElement, across: number, along: number, edge: DockEdge) {
  const isRow = dockIsRow(edge);
  const fullAcross = isRow ? dock.offsetHeight : dock.offsetWidth;
  const fullAlong = isRow ? dock.offsetWidth : dock.offsetHeight;
  const stripAlong = Math.min(DOCK_STRIP.length, fullAlong);
  const shownAcross = DOCK_STRIP.thickness + (fullAcross - DOCK_STRIP.thickness) * across;
  const shownAlong = stripAlong + (fullAlong - stripAlong) * along;
  const round = Math.max(0, Math.min(shownAcross / 2, 26));
  const ends = Math.max(0, (fullAlong - shownAlong) / 2);
  const cut = Math.max(0, fullAcross - shownAcross);
  const insets = { right: [ends, 0, ends, cut], left: [ends, cut, ends, 0], bottom: [cut, ends, 0, ends], top: [0, ends, cut, ends] };

  const isWhole = across > 0.999 && along > 0.999;
  const stretch = 1 + (Math.max(1, DOCK_STRIP.length / Math.max(1, fullAlong)) - 1) * (1 - along);
  const axis = isRow ? 'scaleX' : 'scaleY';
  const items = dock.querySelector<HTMLElement>('[data-dock-part="items"]');

  dock.style.clipPath = isWhole ? 'none' : `inset(${insets[edge].map((side) => `${side}px`).join(' ')} round ${round}px)`;
  dock.style.transform = `${dockMotionPush(edge, DOCK_EDGE_GAP * (1 - across))} ${axis}(${stretch})`;
  dock.style.setProperty('--dock-round', isWhole ? '' : `${round}px`);

  if (items) {
    items.style.transform = stretch === 1 ? '' : `${axis}(${1 / stretch})`;
  }
}

function dockMotionItem({ node, face, magnify, press }: DockTypes.DockMotionItem, edge: DockEdge) {
  const shown = face.x;
  const grown = `${(magnify.x - 1) * DOCK_MAGNIFY.margin}px`;

  node.style.opacity = String(dockMotionClamp(shown));
  node.style.transform = `${dockMotionPush(edge, (1 - shown) * 16)} scale(${(0.82 + 0.18 * shown) * magnify.x * press.x})`;
  node.style.filter = shown > 0.98 ? 'none' : `blur(${Math.max(0, (1 - shown) * 5)}px)`;
  node.style.marginBlock = dockIsRow(edge) ? '' : grown;
  node.style.marginInline = dockIsRow(edge) ? grown : '';
}

function dockMotionRoom(gain: number, pitch: number) {
  const neighbours = Array.from({ length: Math.floor(DOCK_MAGNIFY.reach / pitch) }, (_, index) => (1 - ((index + 1) * pitch) / DOCK_MAGNIFY.reach) ** 2);

  return 2 * DOCK_MAGNIFY.margin * DOCK_MAGNIFY.overshoot * gain * neighbours.reduce((sum, near) => sum + 2 * near, 1);
}

function dockMotionFit(items: HTMLElement, look: DockTypes.DockLook) {
  const isRow = dockIsRow(look.edge);
  const style = getComputedStyle(items);
  const gap = Number.parseFloat(isRow ? style.columnGap : style.rowGap) || 0;
  const padding = Number.parseFloat(isRow ? style.paddingLeft : style.paddingTop) || 0;
  const nodes = [...items.children].filter((node): node is HTMLElement => node instanceof HTMLElement);
  const lengths = nodes.map((node) => (isRow ? node.offsetWidth : node.offsetHeight));
  const natural = lengths.reduce((sum, length) => sum + length + gap, 2 * padding - gap);
  const pitch = Math.max(1, ...nodes.filter((node) => node.dataset.dockSeat !== undefined).map((node) => (isRow ? node.offsetWidth : node.offsetHeight))) + gap;
  const space = (isRow ? innerWidth : innerHeight) - 2 * DOCK_EDGE_GAP;

  return Math.max(0.1, Math.min(look.size, space / (natural + dockMotionRoom(look.gain, pitch))));
}

function dockMotionNear(state: DockTypes.DockMotionState, dock: HTMLElement | null) {
  const box = dock?.getBoundingClientRect();
  const at = state.pointer;

  return Boolean(at?.isInside && box && state.isOpen && at.x >= box.left - 10 && at.x <= box.right + 10 && at.y >= box.top - 10 && at.y <= box.bottom + 10);
}

export function dockMotion() {
  const springs = {
    across: dockSpring(...DOCK_SPRINGS.across, 1),
    along: dockSpring(...DOCK_SPRINGS.along, 1),
    fill: dockSpring(...DOCK_SPRINGS.fill, 1),
    faces: new Map<string, DockTypes.DockSpring>(),
    magnify: new Map<string, DockTypes.DockSpring>(),
    press: new Map<string, DockTypes.DockSpring>(),
  };

  const state: DockTypes.DockMotionState = {
    root: null,
    isOpen: null,
    look: { edge: 'right', gain: 0.3, size: 1, isStill: false },
    fit: 1,
    pointer: null,
    frame: 0,
    last: 0,
    timers: [],
  };

  const dockMotionKeys = () => {
    const items = dockMotionPart(state.root, 'items');

    return items ? [...items.children].filter((node): node is HTMLElement => node instanceof HTMLElement) : [];
  };

  const dockMotionItems = (dock: HTMLElement | null): DockTypes.DockMotionItem[] => {
    const isNear = dockMotionNear(state, dock);
    const isRow = dockIsRow(state.look.edge);
    const at = state.pointer;

    return dockMotionKeys().map((node) => {
      const key = node.dataset.dockItem ?? '';
      const face = springs.faces.get(key) ?? dockSpring(...DOCK_SPRINGS.face, state.isOpen ? 1 : 0);
      const magnify = springs.magnify.get(key) ?? dockSpring(...DOCK_SPRINGS.magnify, 1);
      const press = springs.press.get(key) ?? dockSpring(...DOCK_SPRINGS.press, 1);
      const middle = node.getBoundingClientRect();
      const centre = isRow ? middle.left + middle.width / 2 : middle.top + middle.height / 2;
      const distance = at ? Math.abs((isRow ? at.x : at.y) - centre) : Infinity;
      const reach = isNear && node.dataset.dockSeat !== undefined ? Math.max(0, 1 - distance / (DOCK_MAGNIFY.reach * state.fit)) : 0;

      springs.faces.set(key, face);
      springs.magnify.set(key, magnify);
      springs.press.set(key, press);
      magnify.to = 1 + state.look.gain * reach * reach;

      return { node, face, magnify, press };
    });
  };

  const dockMotionFrame = (now: number) => {
    const seconds = Math.min(DOCK_FRAME_MAX_S, (now - state.last) / 1000);
    const isInstant = state.look.isStill || matchMedia(DOCK_REDUCED_MOTION).matches;
    const dock = dockMotionPart(state.root, 'dock');
    const glass = dockMotionPart(state.root, 'glass');
    const glow = dockMotionPart(state.root, 'glow');
    const list = dockMotionPart(state.root, 'items');

    state.fit = list ? dockMotionFit(list, state.look) : state.look.size;
    dock?.parentElement?.style.setProperty('--dock-size', String(state.fit));

    const items = dockMotionItems(dock);
    const all = [springs.across, springs.along, springs.fill, ...items.flatMap(({ face, magnify, press }) => [face, magnify, press])];

    state.last = now;
    all.forEach((spring) => dockSpringStep(spring, seconds, isInstant));

    if (dock) {
      dockMotionBody(dock, springs.across.x, springs.along.x, state.look.edge);
    }

    if (glass && glow) {
      glass.style.opacity = String(dockMotionClamp(springs.fill.x));
      glow.style.opacity = String(dockMotionClamp(1 - springs.fill.x * 1.4));
    }

    items.forEach((item) => dockMotionItem(item, state.look.edge));
    state.frame = all.every(dockSpringRests) ? 0 : requestAnimationFrame(dockMotionFrame);
  };

  const dockMotionKick = () => {
    if (state.frame !== 0) {
      return;
    }

    state.last = performance.now();
    state.frame = requestAnimationFrame(dockMotionFrame);
  };

  const dockMotionLater = (ms: number, act: () => void) => {
    state.timers.push(setTimeout(() => {
      act();
      dockMotionKick();
    }, ms));
  };

  const dockMotionFaces = (to: number, delay: (index: number, count: number) => number) => {
    const keys = dockMotionKeys().map((node) => node.dataset.dockItem ?? '');

    keys.forEach((key, index) => dockMotionLater(delay(index, keys.length), () => {
      const face = springs.faces.get(key);

      if (!face) {
        return;
      }

      dockSpringTune(face, to === 1 ? DOCK_SPRINGS.faceOpening : DOCK_SPRINGS.face);
      face.to = to;
    }));
  };

  const dockMotionBodyTo = (isOpen: boolean) => {
    dockSpringTune(springs.across, isOpen ? DOCK_SPRINGS.acrossOpening : DOCK_SPRINGS.across);
    dockSpringTune(springs.along, isOpen ? DOCK_SPRINGS.alongOpening : DOCK_SPRINGS.along);
    dockSpringTune(springs.fill, isOpen ? DOCK_SPRINGS.fillOpening : DOCK_SPRINGS.fill);
    springs.across.to = isOpen ? 1 : 0;
    springs.along.to = isOpen ? 1 : 0;
    springs.fill.to = isOpen ? 1 : 0;
  };

  const dockMotionOpen = (isOpen: boolean) => {
    if (isOpen === state.isOpen) {
      return;
    }

    if (state.isOpen === null) {
      state.isOpen = isOpen;
      [springs.across, springs.along, springs.fill, ...springs.faces.values()].forEach((spring) => dockSpringJump(spring, isOpen ? 1 : 0));
      dockMotionKick();

      return;
    }

    state.isOpen = isOpen;
    state.timers.forEach(clearTimeout);
    state.timers = [];

    if (isOpen) {
      dockMotionBodyTo(true);
      dockMotionFaces(1, (index) => DOCK_FACE_DELAY.first + index * DOCK_FACE_DELAY.apart);
    } else {
      dockMotionFaces(0, (index, count) => (count - 1 - index) * DOCK_FACE_DELAY.leaving);
      dockMotionLater(DOCK_FACE_DELAY.body, () => dockMotionBodyTo(false));
    }

    dockMotionKick();
  };

  return {
    kick: dockMotionKick,
    open: dockMotionOpen,
    mount: (root: HTMLElement | null) => {
      removeEventListener('resize', dockMotionKick);

      if (root) {
        addEventListener('resize', dockMotionKick);
      }

      state.root = root;
      dockMotionKick();
    },
    look: (look: DockTypes.DockLook) => {
      state.look = look;
      dockMotionKick();
    },
    pointer: (pointer: DockTypes.DockPointer) => {
      state.pointer = pointer;
      dockMotionKick();
    },
    press: (key: string, isDown: boolean) => {
      const spring = springs.press.get(key);

      if (spring) {
        spring.to = isDown ? 0.9 : 1;
        dockMotionKick();
      }
    },
  };
}
