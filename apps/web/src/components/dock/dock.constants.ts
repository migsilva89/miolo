export const DOCK_REFRESH_MS = 3_000;

export const DOCK_FIRST_BOTS = 6;

export const DOCK_BRAIN_LIGHT = { brightness: 0.55, glow: 0.35 };

export const DOCK_SPRING_STEPS = 4;

export const DOCK_SPRING_REST = { x: 1e-4, v: 1e-3 };

export const DOCK_SPRINGS = {
  across: [0.42, 0.78],
  along: [0.55, 0.86],
  fill: [0.35, 1],
  face: [0.5, 0.74],
  acrossOpening: [0.26, 0.82],
  alongOpening: [0.32, 0.88],
  fillOpening: [0.22, 1],
  faceOpening: [0.32, 0.8],
  magnify: [0.28, 0.7],
  press: [0.22, 0.6],
  pop: [0.6, 0.72],
} as const;

export const DOCK_STRIP = { thickness: 6, length: 230, zone: 16, zoneLength: 300 };

export const DOCK_OPEN_REST_MS = 15;

export const DOCK_LEAVE_MS = 420;

export const DOCK_JOB_MS = 5_000;

export const DOCK_FACE_DELAY = { first: 30, apart: 12, leaving: 14, body: 90 };

export const DOCK_MAGNIFY = { reach: 120, margin: 18, overshoot: 1.1 };

export const DOCK_FRAME_MAX_S = 0.032;

export const DOCK_EDGE_GAP = 8;

export const DOCK_REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export const DOCK_GLASS_TODAY = 86;
