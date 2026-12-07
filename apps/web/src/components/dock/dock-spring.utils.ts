import { DOCK_SPRING_REST, DOCK_SPRING_STEPS } from './dock.constants';
import type { DockSpring } from '../../types/dock.types';

export function dockSpring(response: number, damping: number, at = 0): DockSpring {
  return { x: at, v: 0, to: at, k: (2 * Math.PI / response) ** 2, c: 4 * Math.PI * damping / response };
}

export function dockSpringTune(spring: DockSpring, [response, damping]: readonly [number, number]) {
  spring.k = (2 * Math.PI / response) ** 2;
  spring.c = 4 * Math.PI * damping / response;
}

export function dockSpringJump(spring: DockSpring, at: number) {
  spring.x = at;
  spring.to = at;
  spring.v = 0;
}

export function dockSpringStep(spring: DockSpring, seconds: number, isInstant: boolean) {
  if (isInstant) {
    spring.x = spring.to;
    spring.v = 0;

    return;
  }

  const dt = seconds / DOCK_SPRING_STEPS;

  for (let step = 0; step < DOCK_SPRING_STEPS; step += 1) {
    const pull = -spring.k * (spring.x - spring.to) - spring.c * spring.v;

    spring.v += pull * dt;
    spring.x += spring.v * dt;
  }
}

export function dockSpringRests(spring: DockSpring): boolean {
  return Math.abs(spring.x - spring.to) < DOCK_SPRING_REST.x && Math.abs(spring.v) < DOCK_SPRING_REST.v;
}

export function dockSpringEasing(response: number, damping: number) {
  const spring = dockSpring(response, damping);
  const frame = 1 / 120;
  const points: number[] = [0];

  spring.to = 1;

  while (!dockSpringRests(spring) && points.length < 480) {
    dockSpringStep(spring, frame, false);
    points.push(spring.x);
  }

  const every = Math.max(1, Math.round(points.length / 48));
  const kept = points.filter((_, index) => index % every === 0);

  return { easing: `linear(${[...kept, 1].map((point) => point.toFixed(4)).join(', ')})`, ms: Math.round(points.length * frame * 1000) };
}
