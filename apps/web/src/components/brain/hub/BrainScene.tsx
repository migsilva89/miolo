import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import CameraControls from "camera-controls";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildBrain, buildThreads, layoutNotes } from "./shape";
import styles from "./brain.module.css";
import { FRAME_IS_WINDOWS, FRAME_MIN_MS } from "../../../services/frame/frame.constants";

export interface Note { id: string; area: string; type: string; date: string; open: boolean; body: string; title?: string; scale?: number; color?: string }
export interface NoteLink { source: string; target: string }

interface Props {
  notes: Note[];
  links: NoteLink[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onHover: (hover: { id: string; x: number; y: number } | null) => void;
  /** An element the scene keeps pinned to the selected note on screen, for a popover. */
  anchor: RefObject<HTMLDivElement | null>;
  /** Notes whose screen position the scene writes here every frame, for the cards wired to them. */
  pins?: RefObject<Map<string, ScreenPoint>>;
  /** Notes to light up while nothing is selected, e.g. the ones written last night. */
  glow?: string[];
  /** A panel covers the brain: stop redrawing it every frame, so scrolling the panel stays smooth. */
  paused?: boolean;
  /** Flat: the brain pressed into a 2D map, seen straight on; drag moves it instead of turning it. */
  flat?: boolean;
  /** A note to light as if hovered, e.g. while the pointer is on the card wired to it. */
  hoverNote?: string | null;
  /** How bright the scene is and how much its light spreads; 1 and 1 are the calm default. */
  look?: { brightness: number; glow: number };
}
export interface ScreenPoint { x: number; y: number; visible: boolean }

CameraControls.install({ THREE });

// The canvas is the page's one memorable detail; its colours live here, outside Arc's tokens.
// One colour per area (Miolo gives one to each space), so sources read at a glance.
export const AREAS: Record<string, { label: string; color: string }> = {
  amber: { label: "Amber", color: "#f2c28b" },
  rose: { label: "Rose", color: "#f29a9a" },
  mint: { label: "Mint", color: "#8fe0b4" },
  sky: { label: "Sky", color: "#8fb8f5" },
  lilac: { label: "Lilac", color: "#c6a6f5" },
};
/** The brain's dust, the warm tint of every point that is not a note. */
export const BRAIN_DUST = "#d9b48a";

const areaColor = (area: string) => new THREE.Color(AREAS[area]?.color ?? "#d8d0c4");
const HOT = new THREE.Color("#fff6ea");
const SEGMENTS = 28;
const RESTING_LINKS = 450;
// A lit note's links share this much light between them, so a note linked to dozens of others glows like one
// with a handful instead of adding up to a white glare where its links meet.
const LIT_LINKS = 8;
const BLOOM = { strength: 0.42, radius: 0.08, threshold: 0.2 };
const HOME = { target: new THREE.Vector3(0, -0.05, 0), distance: 7 };
// On Windows the scene took about 60% of the GPU (WebView2 on a 4K screen, bloom on top); there it draws at no more
// than 1x the screen's pixels and, while it only drifts, at 30 frames a second (FRAME_MIN_MS).
const MAX_PIXEL_RATIO = FRAME_IS_WINDOWS ? 1 : 2;
const titleOf = (id: string) => id.replace(/-/g, " ").replace(/^\w/, c => c.toUpperCase());

const pointsVertex = /* glsl */ `
  attribute float size;
  attribute float phase;
  attribute vec3 tint;
  uniform float time;
  uniform float pixelRatio;
  uniform float brightness;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float depth = -mv.z;
    float twinkle = 0.78 + 0.22 * sin(time * 1.3 + phase * 6.2831);
    gl_PointSize = min(size * twinkle * pixelRatio * (3.4 / depth), 46.0 * pixelRatio);
    gl_Position = projectionMatrix * mv;
    // Far points fade, and points right at the lens fade, so flying inside stays clean.
    float far = clamp(1.25 - depth / 11.0, 0.3, 1.0);
    float near = smoothstep(0.08, 0.6, depth);
    vTint = tint * brightness;
    vAlpha = twinkle * far * near;
  }
`;
const pointsFragment = /* glsl */ `
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vTint, core * core * vAlpha);
  }
`;


export function BrainScene({ notes, links, selectedId, onSelect, onHover, anchor, pins, glow, paused, hoverNote, flat, look }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const api = useRef<{ select: (id: string | null) => void; glow: (ids: string[]) => void; hover: (id: string | null) => void; flat: (on: boolean) => void; look: (brightness: number, glow: number) => void } | null>(null);
  const pausedRef = useRef(!!paused);
  pausedRef.current = !!paused;
  const callbacks = useRef({ onSelect, onHover });
  callbacks.current = { onSelect, onHover };

  useEffect(() => {
    const el = mount.current!;
    const labelLayer = labelsRef.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, el.clientWidth / el.clientHeight, 0.01, 60);
    camera.position.set(2.4, 0.9, 6.4);

    // Predictable: drag turns around the centre, the wheel or a pinch zooms toward the centre
    // (far enough to go inside), right-drag or two fingers move. Light smoothing, no drift while touching.
    const controls = new CameraControls(camera, renderer.domElement);
    controls.smoothTime = reduce ? 0 : 0.16;
    controls.draggingSmoothTime = 0.04;
    controls.azimuthRotateSpeed = 1;
    controls.polarRotateSpeed = 1;
    controls.dollySpeed = 0.8;
    controls.truckSpeed = 1;
    controls.dollyToCursor = false;
    controls.infinityDolly = false;
    controls.minDistance = 0.35;
    controls.maxDistance = 12;
    controls.setLookAt(camera.position.x, camera.position.y, camera.position.z, HOME.target.x, HOME.target.y, HOME.target.z, false);
    let lastInput = performance.now();
    controls.addEventListener("controlstart", () => { lastInput = performance.now(); });
    controls.addEventListener("control", () => { lastInput = performance.now(); });

    const brain = new THREE.Group();
    brain.rotation.set(0.05, -0.5, 0);
    scene.add(brain);

    const uniforms = { time: { value: 0 }, pixelRatio: { value: renderer.getPixelRatio() }, brightness: { value: 1 } };
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: pointsVertex, fragmentShader: pointsFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const makePoints = (count: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      g.setAttribute("size", new THREE.BufferAttribute(new Float32Array(count), 1));
      g.setAttribute("phase", new THREE.BufferAttribute(new Float32Array(count), 1));
      g.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      return g;
    };

    // 1. The body: dust shaped like a brain.
    const { points, rand } = buildBrain();
    const dust = makePoints(points.length);
    const dPos = dust.attributes.position.array as Float32Array, dSize = dust.attributes.size.array as Float32Array;
    const dPhase = dust.attributes.phase.array as Float32Array, dTint = dust.attributes.tint.array as Float32Array;
    const warm = new THREE.Color(BRAIN_DUST);
    points.forEach((p, i) => {
      dPos.set([p.x, p.y, p.z], i * 3);
      dSize[i] = p.surface ? 1.2 + rand() * 1.2 : 0.8 + rand() * 0.6;
      dPhase[i] = rand();
      const c = warm.clone().multiplyScalar((p.surface ? 0.42 : 0.18) * (0.7 + rand() * 0.5));
      dTint.set([c.r, c.g, c.b], i * 3);
    });
    const dustBase = Float32Array.from(dTint);
    brain.add(new THREE.Points(dust, material));

    // 2. A faint surface mesh so the shape reads as tissue.
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.BufferAttribute(buildThreads(points, rand, 2200, 0.15), 3));
    const meshMat = new THREE.LineBasicMaterial({ color: warm, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false });
    brain.add(new THREE.LineSegments(mesh, meshMat));

    // 3. Notes, placed in the region that matches their area, sized by how connected they are.
    const index = new Map<string, number>();
    const notePos: THREE.Vector3[] = [];
    const noteColor: THREE.Color[] = [];
    const degree = new Map<string, number>();
    links.forEach(l => { degree.set(l.source, (degree.get(l.source) ?? 0) + 1); degree.set(l.target, (degree.get(l.target) ?? 0) + 1); });
    const noteGeo = makePoints(notes.length);
    const nPos = noteGeo.attributes.position.array as Float32Array, nSize = noteGeo.attributes.size.array as Float32Array;
    const nPhase = noteGeo.attributes.phase.array as Float32Array, nTint = noteGeo.attributes.tint.array as Float32Array;
    // Square root, so the best-linked notes stand out without the many small ones shrinking away.
    const scaleOf = new Map(notes.map(n => [n.id, n.scale ?? 1]));
    const baseSize = (id: string) => (12 + Math.min(22, Math.sqrt(degree.get(id) ?? 0) * 4.2)) * (scaleOf.get(id) ?? 1);
    const placed = layoutNotes(notes.map(n => n.id), links, points, rand);
    notes.forEach((note, i) => {
      const v = new THREE.Vector3(placed[i].x, placed[i].y, placed[i].z);
      index.set(note.id, i);
      notePos.push(v);
      noteColor.push(note.color ? new THREE.Color(note.color) : areaColor(note.area));
      nPos.set([v.x, v.y, v.z], i * 3);
      nPhase[i] = rand();
    });
    brain.add(new THREE.Points(noteGeo, material));

    // 4. Real links between notes: arcs that dive through the brain like fibres, coloured from one topic to the other.
    const valid = links.filter(l => index.has(l.source) && index.has(l.target) && l.source !== l.target);
    const curves = valid.map(l => {
      const a = notePos[index.get(l.source)!], b = notePos[index.get(l.target)!];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const control = mid.multiplyScalar(0.35 + 0.25 * (1 - Math.min(1, a.distanceTo(b) / 2.4)));
      return new THREE.QuadraticBezierCurve3(a, control, b);
    });
    const fibre = new THREE.BufferGeometry();
    const fPos = new Float32Array(curves.length * SEGMENTS * 6);
    const fCol = new Float32Array(curves.length * SEGMENTS * 6);
    curves.forEach((c, k) => {
      const pts = c.getPoints(SEGMENTS);
      for (let s = 0; s < SEGMENTS; s++) fPos.set([pts[s].x, pts[s].y, pts[s].z, pts[s + 1].x, pts[s + 1].y, pts[s + 1].z], (k * SEGMENTS + s) * 6);
    });
    fibre.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
    fibre.setAttribute("color", new THREE.BufferAttribute(fCol, 3));
    const fibreMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    brain.add(new THREE.LineSegments(fibre, fibreMat));

    // 5. Signals travelling along every link.
    const pulses = makePoints(curves.length);
    const pPos = pulses.attributes.position.array as Float32Array, pSize = pulses.attributes.size.array as Float32Array;
    const pPhase = pulses.attributes.phase.array as Float32Array, pTint = pulses.attributes.tint.array as Float32Array;
    const pulseSpeed = curves.map(() => 0.08 + rand() * 0.12);
    curves.forEach((_, k) => { pPhase[k] = rand(); });
    brain.add(new THREE.Points(pulses, material));

    // A dense brain rests dimmer, so hundreds of notes never blur into one glare.
    // At rest only the best-linked fibres show, so a big brain keeps its shape; the rest appear on focus.
    const resting = new Set(valid.map((_, k) => k).sort((a, b) => (degree.get(valid[b].source) ?? 0) + (degree.get(valid[b].target) ?? 0) - (degree.get(valid[a].source) ?? 0) - (degree.get(valid[a].target) ?? 0)).slice(0, RESTING_LINKS));
    const calm = Math.min(1, Math.max(0.4, Math.sqrt(350 / Math.max(1, resting.size))));
    const crowd = Math.min(1, Math.max(0.4, Math.sqrt(250 / Math.max(1, notes.length))));
    // State: what is lit.
    let hoverId: string | null = null;
    let cardHover: string | null = null; // lit from outside, by a card
    let selected: string | null = null;
    let glowing = new Set<string>();
    const neighboursOf = (id: string | null) => {
      const set = new Set<string>();
      if (id) valid.forEach(l => { if (l.source === id) set.add(l.target); if (l.target === id) set.add(l.source); });
      return set;
    };
    const tmp = new THREE.Color();
    let dirty = true; // something changed that a paused scene still has to show once
    let flatTarget = 0, flatNow = 0; // 0 is the 3D brain, 1 the flat map
    const paint = () => {
      dirty = true;
      const focus = selected ?? hoverId ?? cardHover;
      const near = neighboursOf(focus);
      const lit = !focus && glowing.size > 0;
      const isHit = (l: NoteLink) => focus ? l.source === focus || l.target === focus : lit && (glowing.has(l.source) || glowing.has(l.target));
      const share = Math.min(1, Math.sqrt(LIT_LINKS / Math.max(1, valid.filter(isHit).length)));
      notes.forEach((note, i) => {
        const on = note.id === focus, n = near.has(note.id), s = baseSize(note.id), g = lit && glowing.has(note.id);
        nSize[i] = on ? s * 2.2 : n ? s * (0.8 + 0.55 * share) : g ? s * 2 : focus ? s * 0.7 : lit ? s * 0.8 : s * (0.6 + 0.4 * crowd);
        const c = on || g ? HOT : noteColor[i].clone().multiplyScalar((focus && !n) || lit ? 0.35 : focus ? 0.4 + 0.6 * share : 0.35 + 0.65 * crowd);
        nTint.set([c.r, c.g, c.b], i * 3);
      });
      noteGeo.attributes.size.needsUpdate = true;
      noteGeo.attributes.tint.needsUpdate = true;
      valid.forEach((l, k) => {
        // Lit notes (a hovered card's, or last night's) light their branches too.
        const hit = isHit(l);
        const strength = hit ? (selected ? 1 : focus ? 0.65 : 0.22) * share : focus || lit ? 0.02 : resting.has(k) ? 0.085 * calm : 0;
        const ca = noteColor[index.get(l.source)!], cb = noteColor[index.get(l.target)!];
        for (let s = 0; s < SEGMENTS; s++) {
          // Brighter in the middle of the arc, so fibres read as light travelling, not wires.
          const t0 = s / SEGMENTS, t1 = (s + 1) / SEGMENTS;
          const g0 = strength * (0.5 + 0.5 * Math.sin(Math.PI * t0)), g1 = strength * (0.5 + 0.5 * Math.sin(Math.PI * t1));
          const o = (k * SEGMENTS + s) * 6;
          tmp.copy(ca).lerp(cb, t0).multiplyScalar(g0); fCol.set([tmp.r, tmp.g, tmp.b], o);
          tmp.copy(ca).lerp(cb, t1).multiplyScalar(g1); fCol.set([tmp.r, tmp.g, tmp.b], o + 3);
        }
        pSize[k] = hit ? 9 * Math.max(0.5, share) : focus || lit || !resting.has(k) ? 0 : 3.4 * calm;
        const pc = hit ? tmp.copy(HOT).multiplyScalar(Math.max(0.4, share)) : ca;
        pTint.set([pc.r, pc.g, pc.b], k * 3);
      });
      fibre.attributes.color.needsUpdate = true;
      pulses.attributes.size.needsUpdate = true;
      pulses.attributes.tint.needsUpdate = true;
      const k = focus ? 0.35 : 1;
      for (let i = 0; i < dTint.length; i++) dTint[i] = dustBase[i] * k;
      dust.attributes.tint.needsUpdate = true;
      meshMat.opacity = (focus ? 0.025 : 0.08) * uniforms.brightness.value;
      renderLabels(near);
    };

    // Labels: the neighbours of the open note, clickable to jump along a link.
    let labels: { el: HTMLElement; pos: THREE.Vector3 }[] = [];
    const renderLabels = (near: Set<string>) => {
      labelLayer.replaceChildren();
      labels = [];
      const add = (text: string, pos: THREE.Vector3, kind: "near", color: string, id?: string) => {
        const node = document.createElement(id ? "button" : "span");
        node.className = `${styles.label} ${styles[kind]}`;
        node.style.setProperty("--topic", color);
        node.textContent = text;
        if (id) { (node as HTMLButtonElement).type = "button"; node.addEventListener("click", () => callbacks.current.onSelect(id)); }
        labelLayer.appendChild(node);
        labels.push({ el: node, pos });
      };
      if (selected) {
        near.forEach(id => add(notes[index.get(id)!].title ?? titleOf(id), notePos[index.get(id)!], "near", AREAS[notes[index.get(id)!].area]?.color ?? "#d8d0c4", id));
      }
    };

    // Camera flights: toward a note when it is chosen, back out when it is closed.
    const flyTo = (target: THREE.Vector3, distance: number, inward: boolean) => {
      controls.normalizeRotations(); // after many turns, fly the short way round instead of unwinding them
      const current = controls.getTarget(new THREE.Vector3());
      const dir = camera.position.clone().sub(current).normalize();
      if (inward) dir.lerp(target.clone().sub(HOME.target).normalize(), 0.5).normalize(); // approach from outside, along the note's direction
      const to = target.clone().add(dir.multiplyScalar(distance));
      controls.setLookAt(to.x, to.y, to.z, target.x, target.y, target.z, true);
    };
    const worldOf = (id: string) => notePos[index.get(id)!].clone().applyMatrix4(brain.matrixWorld);

    api.current = {
      select(id) {
        selected = id && index.has(id) ? id : null;
        paint();
        if (selected) flyTo(worldOf(selected), 2.4, true);
        else flyTo(HOME.target, fitDistance(), false);
      },
      glow(ids) { glowing = new Set(ids); paint(); },
      hover(id) { cardHover = id && index.has(id) ? id : null; paint(); },
      look(brightness, glow) {
        uniforms.brightness.value = brightness;
        fibreMat.color.setScalar(brightness);
        bloom.strength = BLOOM.strength * glow;
        paint();
      },
      // 2D: the depth eases to almost nothing and the camera faces it; drag pans, the wheel still zooms.
      flat(on) {
        if (flatTarget === (on ? 1 : 0)) return;
        flatTarget = on ? 1 : 0;
        controls.azimuthRotateSpeed = on ? 0 : 1;
        controls.polarRotateSpeed = on ? 0 : 1;
        controls.mouseButtons.left = on ? CameraControls.ACTION.TRUCK : CameraControls.ACTION.ROTATE;
        controls.touches.one = on ? CameraControls.ACTION.TOUCH_TRUCK : CameraControls.ACTION.TOUCH_ROTATE;
        controls.normalizeRotations();
        const t = HOME.target, d = fitDistance();
        if (on) controls.setLookAt(t.x, t.y, t.z + d, t.x, t.y, t.z, !reduce);
        else { const dir = new THREE.Vector3(2.4, 0.9, 6.4).normalize().multiplyScalar(d); controls.setLookAt(t.x + dir.x, t.y + dir.y, t.z + dir.z, t.x, t.y, t.z, !reduce); }
        dirty = true;
      },
    };

    // Bloom gives the soft light of the reference image.
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(el.clientWidth, el.clientHeight), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // Picking: the nearest note on screen within a few pixels.
    const v = new THREE.Vector3();
    // Measured once per drawn frame and on resize, not once per label: reading layout for every label every frame
    // kept the page busy.
    let rect = renderer.domElement.getBoundingClientRect();
    const project = (p: THREE.Vector3) => {
      v.copy(p).applyMatrix4(brain.matrixWorld).project(camera);
      return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height, z: v.z, visible: v.z < 1 && v.z > -1 };
    };
    const nearest = (cx: number, cy: number) => {
      // Among the notes under the pointer, the one closest to the camera wins, so the far side never steals a click.
      let best: { id: string; z: number; x: number; y: number } | null = null;
      notes.forEach((note, i) => {
        const p = project(notePos[i]);
        if (!p.visible || Math.hypot(p.x - cx, p.y - cy) > 22) return;
        if (!best || p.z < best.z) best = { id: note.id, z: p.z, x: p.x, y: p.y };
      });
      return best as { id: string; z: number; x: number; y: number } | null;
    };
    let down = { x: 0, y: 0 };
    const cvs = renderer.domElement;
    cvs.addEventListener("pointermove", e => {
      const hit = nearest(e.clientX, e.clientY);
      cvs.style.cursor = hit ? "pointer" : "grab";
      const id = hit?.id ?? null;
      if (id !== hoverId) { hoverId = id; if (!selected) paint(); }
      callbacks.current.onHover(hit && !selected ? { id: hit.id, x: hit.x, y: hit.y } : null);
    });
    cvs.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY }; });
    cvs.addEventListener("pointerup", e => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; // a drag, not a click
      callbacks.current.onSelect(nearest(e.clientX, e.clientY)?.id ?? null);
    });
    cvs.addEventListener("pointerleave", () => { hoverId = null; if (!selected) paint(); callbacks.current.onHover(null); });
    cvs.addEventListener("dblclick", () => callbacks.current.onSelect(null));

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h); composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      rect = renderer.domElement.getBoundingClientRect();
      dirty = true;
    };
    resize();
    // Fit the whole brain (about 3 units wide) on narrow screens too.
    const fitDistance = () => Math.max(HOME.distance, 1.7 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
    controls.dollyTo(fitDistance(), false);
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    paint();

    let frame = 0;
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      if (pausedRef.current && !dirty) { last = now; frame = requestAnimationFrame(loop); return; }
      const isIdle = !dirty && !flatTarget && !selected && !hoverId && !cardHover && now - lastInput > 8000;
      if (isIdle && now - last < FRAME_MIN_MS) { frame = requestAnimationFrame(loop); return; }
      const dt = (now - last) / 1000;
      last = now;
      dirty = false;
      rect = renderer.domElement.getBoundingClientRect();
      const t = reduce ? 0 : now / 1000;
      uniforms.time.value = t;
      // Drift slowly when nobody is touching it and nothing is open.
      if (!reduce && !flatTarget && !selected && !hoverId && !cardHover && now - lastInput > 8000) controls.rotate(dt * 0.04, 0, false);
      if (Math.abs(flatTarget - flatNow) > 0.001) {
        flatNow = reduce ? flatTarget : flatNow + (flatTarget - flatNow) * Math.min(1, dt * 5);
        brain.scale.z = 1 - 0.97 * flatNow;
        brain.rotation.set(0.05 * (1 - flatNow), -0.5 * (1 - flatNow), 0);
        dirty = true;
      }
      curves.forEach((c, k) => {
        const p = c.getPoint((t * pulseSpeed[k] + pPhase[k]) % 1);
        pPos[k * 3] = p.x; pPos[k * 3 + 1] = p.y; pPos[k * 3 + 2] = p.z;
      });
      pulses.attributes.position.needsUpdate = true;
      controls.update(dt);
      composer.render();
      const pin = anchor.current;
      if (pin) {
        if (selected) {
          const p = project(notePos[index.get(selected)!]);
          pin.style.transform = `translate(${p.x}px, ${p.y}px)`;
          pin.style.visibility = p.visible ? "visible" : "hidden";
        } else pin.style.visibility = "hidden";
      }
      pins?.current?.forEach((_, id) => {
        const i = index.get(id);
        if (i !== undefined) pins.current!.set(id, project(notePos[i]));
      });
      for (const l of labels) {
        const p = project(l.pos);
        l.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -150%)`;
        l.el.style.opacity = p.visible ? "" : "0";
      }
      frame = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      composer.dispose();
      renderer.dispose();
      el.removeChild(cvs);
      labelLayer.replaceChildren();
      api.current = null;
    };
  }, [notes, links]);

  useEffect(() => { api.current?.select(selectedId); }, [selectedId, notes]);
  useEffect(() => { api.current?.glow(glow ?? []); }, [glow, notes]);
  useEffect(() => { api.current?.hover(hoverNote ?? null); }, [hoverNote, notes]);
  useEffect(() => { api.current?.flat(!!flat); }, [flat, notes]);
  useEffect(() => { api.current?.look(look?.brightness ?? 1, look?.glow ?? 1); }, [look?.brightness, look?.glow, notes]);

  return (
    <>
      <div ref={mount} className={styles.canvas} aria-label="Miolo's brain: everything it knows, as points of light" role="img" />
      <div ref={labelsRef} className={styles.labels} />
    </>
  );
}
