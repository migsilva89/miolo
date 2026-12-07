// Builds a brain-shaped point cloud: two folded hemispheres, temporal lobes,
// a striped cerebellum and the brainstem. Deterministic, so the brain looks
// the same on every load and each note keeps its place.

export type Region = "frontal" | "parietal" | "occipital" | "temporal" | "cerebellum" | "stem";
export interface BrainPoint { x: number; y: number; z: number; region: Region; surface: boolean }

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildBrain(seed = 7) {
  const rand = rng(seed);
  const points: BrainPoint[] = [];
  const dir = () => {
    const u = rand() * 2 - 1, a = rand() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    return [s * Math.cos(a), u, s * Math.sin(a)] as const;
  };
  const gyri = (x: number, y: number, z: number) =>
    0.05 * (Math.sin(7.5 * x + 2.5 * y) * Math.sin(6.5 * y + 4 * z) + 0.55 * Math.sin(13 * x - 9 * y + 5 * z) + 0.3 * Math.sin(19 * y + 7 * x));

  // Cerebrum: one ellipsoid per hemisphere, folded, flat underneath and on the inner face.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2600; i++) {
      const [dx, dy, dz] = dir();
      if (dz * side < -0.55 && rand() > 0.12) continue; // the medial face is mostly hidden
      const r = 1 + gyri(dx, dy, dz);
      let x = 1.22 * dx * r, y = 0.2 + 0.86 * dy * r, z = side * 0.34 + 0.6 * dz * r;
      if (y < -0.28) y = -0.28 + (y + 0.28) * 0.25;
      if (dz * side < -0.55) z = side * (0.05 + Math.abs(z - side * 0.34) * 0.08);
      const region: Region = x > 0.35 ? "frontal" : x < -0.6 ? "occipital" : "parietal";
      points.push({ x, y, z, region, surface: true });
    }
    // Temporal lobe, tucked under the front half.
    for (let i = 0; i < 420; i++) {
      const [dx, dy, dz] = dir();
      if (dy > 0.2) continue;
      const r = 1 + gyri(dx * 2, dy * 2, dz * 2) * 0.8;
      points.push({ x: 0.12 + 0.7 * dx * r, y: -0.32 + 0.3 * dy * r, z: side * 0.48 + 0.3 * dz * r, region: "temporal", surface: true });
    }
  }

  // Cerebellum: a wide oval at the back with fine horizontal folds.
  for (let i = 0; i < 900; i++) {
    const [dx, dy, dz] = dir();
    const r = 1 + 0.06 * Math.sin(38 * dy);
    points.push({ x: -0.86 + 0.42 * dx * r, y: -0.56 + 0.27 * dy * r, z: 0.7 * dz * r, region: "cerebellum", surface: true });
  }

  // Brainstem: a tapering tube that leans back as it goes down.
  for (let i = 0; i < 320; i++) {
    const t = rand(), a = rand() * Math.PI * 2, radius = 0.17 - t * 0.05;
    points.push({ x: -0.3 - t * 0.22 + radius * Math.cos(a) * 0.8, y: -0.42 - t * 0.85, z: radius * Math.sin(a), region: "stem", surface: true });
  }

  // A little dust inside, for depth.
  for (let i = 0; i < 500; i++) {
    const [dx, dy, dz] = dir(), k = Math.cbrt(rand()) * 0.8;
    points.push({ x: 1.1 * dx * k, y: 0.15 + 0.7 * dy * k, z: 0.85 * dz * k, region: "parietal", surface: false });
  }

  return { points, rand };
}

// Short threads between near neighbours: the "network" look.
export function buildThreads(points: BrainPoint[], rand: () => number, sample = 3400, maxDist = 0.15) {
  const picked = points.filter(p => p.surface && rand() < sample / points.length);
  const segments: number[] = [];
  for (let i = 0; i < picked.length; i++) {
    const a = picked[i];
    let best: [number, number][] = [];
    for (let j = 0; j < picked.length; j++) {
      if (i === j) continue;
      const b = picked[j];
      const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
      if (d < maxDist * maxDist) best.push([d, j]);
    }
    best = best.sort((p, q) => p[0] - q[0]).slice(0, 2);
    for (const [, j] of best) if (j > i) { const b = picked[j]; segments.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  }
  return new Float32Array(segments);
}

// Places notes so linked notes sit close together anywhere in the brain: a small force layout
// (links pull, every note pushes the others away) held on the brain's outer shell, then each
// note snaps onto a real surface point. Short links make the branches readable.
const CORTEX_NOTES = 160;

export function layoutNotes(ids: string[], links: { source: string; target: string }[], points: BrainPoint[], rand: () => number) {
  const shell = { cx: 0, cy: 0.12, cz: 0, a: 1.2, b: 0.9, c: 0.95 };
  const toShell = (p: number[]) => {
    const dx = p[0] - shell.cx, dy = p[1] - shell.cy, dz = p[2] - shell.cz;
    const k = Math.sqrt((dx / shell.a) ** 2 + (dy / shell.b) ** 2 + (dz / shell.c) ** 2) || 1;
    p[0] = shell.cx + dx / k; p[1] = shell.cy + dy / k; p[2] = shell.cz + dz / k;
  };
  const index = new Map(ids.map((id, i) => [id, i]));
  const pos = ids.map(() => { const u = rand() * 2 - 1, a = rand() * Math.PI * 2, s = Math.sqrt(1 - u * u); const p = [s * Math.cos(a), u, s * Math.sin(a)]; toShell(p); return p; });
  const edges = links.map(l => [index.get(l.source), index.get(l.target)]).filter((e): e is [number, number] => e[0] !== undefined && e[1] !== undefined && e[0] !== e[1]);

  for (let step = 0; step < 260; step++) {
    const cool = 1 - step / 260;
    const force = pos.map(() => [0, 0, 0]);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      const d = [pos[i][0] - pos[j][0], pos[i][1] - pos[j][1], pos[i][2] - pos[j][2]];
      const r2 = Math.max(0.0025, d[0] ** 2 + d[1] ** 2 + d[2] ** 2), f = 0.0022 / r2;
      for (let k = 0; k < 3; k++) { force[i][k] += d[k] * f; force[j][k] -= d[k] * f; }
    }
    for (const [i, j] of edges) {
      const d = [pos[j][0] - pos[i][0], pos[j][1] - pos[i][1], pos[j][2] - pos[i][2]];
      const r = Math.hypot(d[0], d[1], d[2]) || 1e-6, f = 0.06 * (r - 0.32) / r;
      for (let k = 0; k < 3; k++) { force[i][k] += d[k] * f; force[j][k] -= d[k] * f; }
    }
    for (let i = 0; i < pos.length; i++) {
      for (let k = 0; k < 3; k++) pos[i][k] += Math.max(-0.08, Math.min(0.08, force[i][k])) * cool;
      toShell(pos[i]);
    }
  }

  // The best-linked notes sit on the cortex; the rest sink into the brain, so a big brain fills its volume.
  const degree = ids.map(() => 0);
  edges.forEach(([i, j]) => { degree[i]++; degree[j]++; });
  const onCortex = new Set(ids.map((_, i) => i).sort((i, j) => degree[j] - degree[i]).slice(0, CORTEX_NOTES));

  // Snap each note to the nearest free surface point of the brain itself.
  const surface = points.filter(p => p.surface && p.region !== "stem");
  const taken = new Set<number>();
  return pos.map((p, i) => {
    let best = -1, bestD = Infinity;
    surface.forEach((s, k) => {
      if (taken.has(k)) return;
      const d = (s.x - p[0]) ** 2 + (s.y - p[1]) ** 2 + (s.z - p[2]) ** 2;
      if (d < bestD) { bestD = d; best = k; }
    });
    taken.add(best);
    const s = surface[best];
    if (onCortex.has(i)) return { x: s.x * 1.02, y: s.y * 1.02, z: s.z * 1.02 };
    const depth = 0.3 + 0.62 * Math.cbrt(rand());
    return { x: shell.cx + (s.x - shell.cx) * depth, y: shell.cy + (s.y - shell.cy) * depth, z: shell.cz + (s.z - shell.cz) * depth };
  });
}
