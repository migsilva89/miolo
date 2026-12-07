import { AREAS, BRAIN_DUST } from '../brain/hub/BrainScene';
import { buildBrain } from '../brain/hub/shape';
import { WELCOME_CHATS, WELCOME_EXAMPLES, WELCOME_INTRO_TIMES } from './welcome.constants';
import type * as WelcomeTypes from '../../types/welcome.types';

const WELCOME_INTRO_BRAIN = buildBrain().points;
const WELCOME_INTRO_SPARK = '#fff6ea';

const welcomeIntroBetween = (low: number, high: number) => low + Math.random() * (high - low);
const welcomeIntroClamp = (value: number) => Math.max(0, Math.min(1, value));
const welcomeIntroRgb = (hex: string) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)).join(',');

const WELCOME_INTRO_DUST = welcomeIntroRgb(BRAIN_DUST);
const WELCOME_INTRO_AREAS = Object.values(AREAS).map((area) => welcomeIntroRgb(area.color));

function welcomeIntroCentre(scene: Pick<WelcomeTypes.WelcomeIntroScene, 'width' | 'height'>): WelcomeTypes.WelcomeIntroPoint {
  return { x: scene.width / 2, y: scene.height * 0.42 };
}

const welcomeIntroRadius = (scene: Pick<WelcomeTypes.WelcomeIntroScene, 'width' | 'height'>) => Math.min(scene.width, scene.height) * 0.2;

function welcomeIntroBezier(from: WelcomeTypes.WelcomeIntroPoint, bend: WelcomeTypes.WelcomeIntroPoint, to: WelcomeTypes.WelcomeIntroPoint, at: number) {
  const rest = 1 - at;

  return { x: rest * rest * from.x + 2 * rest * at * bend.x + at * at * to.x, y: rest * rest * from.y + 2 * rest * at * bend.y + at * at * to.y };
}

function welcomeIntroProject(scene: WelcomeTypes.WelcomeIntroScene, point: { x: number; y: number; z: number }, turn: number) {
  const yaw = -0.5 + turn * 0.06;
  const pitch = 0.05;
  const x = point.x * Math.cos(yaw) + point.z * Math.sin(yaw);
  const turned = -point.x * Math.sin(yaw) + point.z * Math.cos(yaw);
  const y = point.y * Math.cos(pitch) - turned * Math.sin(pitch);
  const z = point.y * Math.sin(pitch) + turned * Math.cos(pitch);
  const centre = welcomeIntroCentre(scene);
  const scale = welcomeIntroRadius(scene) * 7 / (7 - z);

  return { x: centre.x + x * scale, y: centre.y - (y + 0.05) * scale };
}

export function welcomeIntroScene(width: number, height: number, cards: WelcomeTypes.WelcomeIntroPoint[]): WelcomeTypes.WelcomeIntroScene {
  const surface = WELCOME_INTRO_BRAIN.filter((point) => point.surface);

  const notes = Array.from({ length: 46 }, (_, index): WelcomeTypes.WelcomeIntroNote => ({
    point: surface[Math.floor(Math.random() * surface.length)],
    color: WELCOME_INTRO_AREAS[index % WELCOME_INTRO_AREAS.length] ?? WELCOME_INTRO_DUST,
    size: welcomeIntroBetween(2.4, 5.6),
    born: WELCOME_INTRO_TIMES.notes + welcomeIntroBetween(0, 1.2),
  }));

  const fibres = Array.from({ length: 22 }, () => [notes[Math.floor(Math.random() * notes.length)], notes[Math.floor(Math.random() * notes.length)]] as const)
    .flatMap(([from, to]) => (from !== to ? [{ from, to, born: Math.max(from.born, to.born) + welcomeIntroBetween(0.1, 0.6) }] : []));

  const size = { width, height };
  const centre = welcomeIntroCentre(size);
  const radius = welcomeIntroRadius(size);

  const wires = cards.map((to, index) => {
    const dx = to.x - centre.x;
    const dy = to.y - centre.y;
    const length = Math.hypot(dx, dy) || 1;
    const from = { x: centre.x + dx / length * radius * 0.9, y: centre.y + dy / length * radius * 0.7 };
    const at = WELCOME_INTRO_TIMES.cards + index * WELCOME_INTRO_TIMES.cardsApart;

    return {
      from,
      bend: { x: (from.x + to.x) / 2 + welcomeIntroBetween(-50, 50), y: (from.y + to.y) / 2 + welcomeIntroBetween(-50, 50) },
      to,
      born: at - WELCOME_INTRO_TIMES.wire,
    };
  });

  return { width, height, points: WELCOME_INTRO_BRAIN, notes, fibres, wires };
}

function welcomeIntroDrawDot(context: CanvasRenderingContext2D, scene: WelcomeTypes.WelcomeIntroScene, seconds: number) {
  const centre = welcomeIntroCentre(scene);
  const glow = context.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, welcomeIntroRadius(scene) * 1.8);

  glow.addColorStop(0, `rgba(${WELCOME_INTRO_DUST},${0.1 * welcomeIntroClamp(seconds / WELCOME_INTRO_TIMES.brain)})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, scene.width, scene.height);

  if (seconds < WELCOME_INTRO_TIMES.brain + 0.5) {
    const grown = welcomeIntroClamp(seconds / WELCOME_INTRO_TIMES.brain);

    context.beginPath();
    context.arc(centre.x, centre.y, 2 + 5 * Math.sin(grown * Math.PI) * (1 + 0.3 * Math.sin(seconds * 12)), 0, Math.PI * 2);
    context.fillStyle = WELCOME_INTRO_SPARK;
    context.shadowColor = BRAIN_DUST;
    context.shadowBlur = 30;
    context.fill();
    context.shadowBlur = 0;
  }
}

function welcomeIntroDrawDust(context: CanvasRenderingContext2D, scene: WelcomeTypes.WelcomeIntroScene, seconds: number, turn: number) {
  const centre = welcomeIntroCentre(scene);
  const grown = welcomeIntroClamp((seconds - WELCOME_INTRO_TIMES.brain) / (WELCOME_INTRO_TIMES.brainGrown - WELCOME_INTRO_TIMES.brain));

  scene.points.forEach((point, index) => {
    const arrived = welcomeIntroClamp((grown - Math.hypot(point.x, point.y, point.z) / 1.4 * 0.75) / 0.25);

    if (!arrived) {
      return;
    }

    const at = welcomeIntroProject(scene, point, turn);
    const eased = 1 - (1 - arrived) ** 3;
    const alpha = (point.surface ? 0.42 : 0.18) * arrived * (0.75 + 0.25 * Math.sin(turn * 2 + index));
    const side = point.surface ? 1.5 : 1.1;

    context.fillStyle = `rgba(${WELCOME_INTRO_DUST},${alpha})`;
    context.fillRect(centre.x + (at.x - centre.x) * eased, centre.y + (at.y - centre.y) * eased, side, side);
  });
}

function welcomeIntroDrawNotes(context: CanvasRenderingContext2D, scene: WelcomeTypes.WelcomeIntroScene, seconds: number, turn: number) {
  const centre = welcomeIntroCentre(scene);

  for (const fibre of scene.fibres) {
    const grown = welcomeIntroClamp((seconds - fibre.born) / 0.7);

    if (grown) {
      const from = welcomeIntroProject(scene, fibre.from.point, turn);
      const to = welcomeIntroProject(scene, fibre.to.point, turn);
      const bend = { x: (from.x + to.x) / 2 * 0.65 + centre.x * 0.35, y: (from.y + to.y) / 2 * 0.65 + centre.y * 0.35 };
      const stroke = context.createLinearGradient(from.x, from.y, to.x, to.y);

      stroke.addColorStop(0, `rgba(${fibre.from.color},.26)`);
      stroke.addColorStop(1, `rgba(${fibre.to.color},.26)`);
      context.strokeStyle = stroke;
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(from.x, from.y);

      for (let step = 1; step <= 16; step++) {
        const at = welcomeIntroBezier(from, bend, to, step / 16 * grown);

        context.lineTo(at.x, at.y);
      }

      context.stroke();
    }
  }

  for (const note of scene.notes) {
    const grown = welcomeIntroClamp((seconds - note.born) / 0.4);

    if (grown) {
      const at = welcomeIntroProject(scene, note.point, turn);
      const radius = note.size * grown * (0.85 + 0.15 * Math.sin(turn * 3 + note.size * 9)) * 3;
      const glow = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);

      glow.addColorStop(0, `rgba(${note.color},.95)`);
      glow.addColorStop(0.35, `rgba(${note.color},.35)`);
      glow.addColorStop(1, `rgba(${note.color},0)`);
      context.fillStyle = glow;
      context.beginPath();
      context.arc(at.x, at.y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function welcomeIntroDrawSpark(context: CanvasRenderingContext2D, at: WelcomeTypes.WelcomeIntroPoint, radius: number, blur: number) {
  context.beginPath();
  context.arc(at.x, at.y, radius, 0, Math.PI * 2);
  context.fillStyle = WELCOME_INTRO_SPARK;
  context.shadowColor = AREAS.amber.color;
  context.shadowBlur = blur;
  context.fill();
  context.shadowBlur = 0;
}

function welcomeIntroDrawWires(context: CanvasRenderingContext2D, scene: WelcomeTypes.WelcomeIntroScene, seconds: number) {
  scene.wires.forEach((wire, index) => {
    const grown = welcomeIntroClamp((seconds - wire.born) / WELCOME_INTRO_TIMES.wire);

    if (!grown) {
      return;
    }

    context.strokeStyle = `rgba(${WELCOME_INTRO_DUST},.32)`;
    context.lineWidth = 1.1;
    context.beginPath();
    context.moveTo(wire.from.x, wire.from.y);

    for (let step = 1; step <= 24; step++) {
      const at = welcomeIntroBezier(wire.from, wire.bend, wire.to, step / 24 * grown);

      context.lineTo(at.x, at.y);
    }

    context.stroke();

    if (grown < 1) {
      welcomeIntroDrawSpark(context, welcomeIntroBezier(wire.from, wire.bend, wire.to, grown), 3, 18);
    } else if (seconds > WELCOME_INTRO_TIMES.title) {
      const travelled = ((seconds - WELCOME_INTRO_TIMES.title) * 0.7 + index * 0.13) % 1;

      welcomeIntroDrawSpark(context, welcomeIntroBezier(wire.from, wire.bend, wire.to, travelled), 2.2, 14);
    }
  });
}

export function welcomeIntroDraw(context: CanvasRenderingContext2D, scene: WelcomeTypes.WelcomeIntroScene, seconds: number, turn: number) {
  context.clearRect(0, 0, scene.width, scene.height);
  welcomeIntroDrawDot(context, scene, seconds);
  context.globalCompositeOperation = 'lighter';
  welcomeIntroDrawDust(context, scene, seconds, turn);
  welcomeIntroDrawNotes(context, scene, seconds, turn);
  context.globalCompositeOperation = 'source-over';
  welcomeIntroDrawWires(context, scene, seconds);

  const flash = 1 - (seconds - WELCOME_INTRO_TIMES.title) / 1.2;

  if (seconds > WELCOME_INTRO_TIMES.title && flash > 0) {
    context.fillStyle = `rgba(255,236,210,${0.1 * flash})`;
    context.fillRect(0, 0, scene.width, scene.height);
  }
}

const welcomeIntroCardAt = (index: number) => WELCOME_INTRO_TIMES.cards + index * WELCOME_INTRO_TIMES.cardsApart;

const welcomeIntroChatAt = (index: number) => WELCOME_INTRO_TIMES.chats[index] ?? WELCOME_INTRO_TIMES.title;

export function welcomeIntroCues(): WelcomeTypes.WelcomeSoundCues {
  return {
    cards: WELCOME_EXAMPLES.map((example, index) => ({ at: welcomeIntroCardAt(index), faces: example.faces.length })),
    chats: WELCOME_CHATS.map((chat, index) => ({
      at: welcomeIntroChatAt(index),
      typingAt: welcomeIntroChatAt(index) + WELCOME_INTRO_TIMES.typingAfter,
      ticks: Math.min(14, Math.floor(chat.lines.join('').length / 8)),
    })),
    tailAt: welcomeIntroChatAt(WELCOME_CHATS.length - 1) + WELCOME_INTRO_TIMES.typingAfter + 1.9,
  };
}

export function welcomeIntroStage(stage: HTMLElement, seconds: number) {
  stage.querySelectorAll('[data-card]').forEach((card, index) => card.toggleAttribute('data-on', seconds >= welcomeIntroCardAt(index)));
  stage.querySelectorAll('[data-chat]').forEach((chat, index) => {
    const typingAt = welcomeIntroChatAt(index) + WELCOME_INTRO_TIMES.typingAfter;
    let left = Math.max(0, Math.floor((seconds - typingAt) * WELCOME_INTRO_TIMES.typingPerSecond));

    chat.toggleAttribute('data-on', seconds >= welcomeIntroChatAt(index));
    chat.toggleAttribute('data-typing', seconds >= typingAt);
    chat.querySelectorAll<HTMLElement>('[data-line]').forEach((line) => {
      const full = line.dataset.line ?? '';
      const shown = full.slice(0, left);

      if (line.textContent !== shown) {
        line.textContent = shown;
      }

      left -= full.length;
    });
    chat.toggleAttribute('data-answered', left > 0);
  });
}
