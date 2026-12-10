import { createContext } from 'react';
import { artifactToolOutput } from '../../types/artifact.types';
import { ARTIFACT_BOARD_BACKGROUND, ARTIFACT_BOARD_PICTURE_MAX, ARTIFACT_BOOTSTRAP, ARTIFACT_FONT_SHEET, ARTIFACT_FRAME_HEIGHT, ARTIFACT_FRAME_TOKENS, ARTIFACT_KIT, ARTIFACT_MERMAID_THEME, ARTIFACT_PICTURE_DROP, ARTIFACT_PICTURE_URLS, ARTIFACT_PICTURE_WIDTH, ARTIFACT_TOOL_NAME, ARTIFACT_VIEWPORT_HEIGHT } from './artifact.constants';
import type { exportToBlob } from '@excalidraw/excalidraw';
import type { ArtifactBoard, ArtifactSpec, BotToolCall } from '@miolo/contracts';

const artifactFontData = new Map<string, Promise<string | null>>();

async function artifactFontRead(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.addEventListener('load', () => resolve(reader.result instanceof ArrayBuffer ? null : reader.result));
    reader.addEventListener('error', () => resolve(null));
    reader.readAsDataURL(blob);
  });
}

async function artifactFontUrl(url: string): Promise<string | null> {
  const known = artifactFontData.get(url);

  if (known) {
    return known;
  }

  const loading = fetch(url)
    .then(async (response) => (response.ok ? artifactFontRead(await response.blob()) : null))
    .catch(() => null);

  artifactFontData.set(url, loading);

  const data = await loading;

  if (!data) {
    artifactFontData.delete(url);
  }

  return data;
}

export async function artifactFonts(html: string): Promise<string> {
  const sheet = [...document.styleSheets].find((candidate) => candidate.href?.endsWith(ARTIFACT_FONT_SHEET));
  const faces = [...sheet?.cssRules ?? []].filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule);
  const quoted = [...html.matchAll(/["']([^"'<>;]{2,60})["']/gu)].map((match) => match[1]);
  const declared = [...html.matchAll(/(?:font-family|--font-[\w-]+)\s*:\s*([^;}<]+)/giu)].flatMap((match) => match[1].split(','));
  const named = new Set([...quoted, ...declared].map((name) => name.replaceAll(/["']/gu, '').trim().toLowerCase()));
  const wanted = faces.filter((face) => named.has(face.style.getPropertyValue('font-family').replaceAll(/["']/gu, '').trim().toLowerCase()));

  const rules = await Promise.all(wanted.map(async (face) => {
    const source = /url\(["']?([^"')]+)["']?\)/u.exec(face.style.getPropertyValue('src'))?.[1];
    const data = source && sheet?.href ? await artifactFontUrl(new URL(source, sheet.href).href) : null;

    return data ? face.cssText.replace(/url\([^)]*\)/u, `url(${data})`) : '';
  }));

  return rules.join('\n');
}

export function artifactFrameDocument(html: string, fonts = ''): string {
  const styles = getComputedStyle(document.documentElement);
  const fixed = html.replaceAll(ARTIFACT_VIEWPORT_HEIGHT, (_, size: string) => `${Number(size) * ARTIFACT_FRAME_HEIGHT.start / 100}px`);
  const tokens = ARTIFACT_FRAME_TOKENS.map((token) => `${token}:${styles.getPropertyValue(token)}`).join(';');

  return `<!doctype html><html><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">
<style>${fonts}:root{color-scheme:dark;${tokens}}${ARTIFACT_KIT}</style>
<script>${ARTIFACT_BOOTSTRAP}</script>
</head><body>${fixed}</body></html>`;
}

function artifactPictureCss(css: string): string {
  return css.replaceAll(/@import[^;]*;?/giu, '').replaceAll(/url\((?!\s*["']?\s*data:)[^)]*\)/giu, 'none');
}

function artifactPictureNodes(html: string): Node[] {
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');

  parsed.querySelectorAll(ARTIFACT_PICTURE_DROP).forEach((node) => node.remove());

  for (const node of parsed.body.querySelectorAll('*')) {
    for (const name of node.getAttributeNames()) {
      const lower = name.toLowerCase();
      const value = node.getAttribute(name) ?? '';

      if (lower.startsWith('on') || (ARTIFACT_PICTURE_URLS.has(lower) && !/^\s*(?:data:|#)/iu.test(value))) {
        node.removeAttribute(name);
      } else if (lower === 'style') {
        node.setAttribute(name, artifactPictureCss(value));
      }
    }
  }

  parsed.querySelectorAll('style').forEach((style) => {
    style.textContent = artifactPictureCss(style.textContent);
  });

  return [...document.importNode(parsed.body, true).childNodes];
}

export async function artifactHtmlPicture(html: string): Promise<string | null> {
  const styles = getComputedStyle(document.documentElement);
  const tokens = ARTIFACT_FRAME_TOKENS.map((token) => `${token}:${styles.getPropertyValue(token)}`).join(';');
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const fixed = html.replaceAll(ARTIFACT_VIEWPORT_HEIGHT, (_, size: string) => `${Number(size) * ARTIFACT_FRAME_HEIGHT.start / 100}px`).replaceAll(':root', ':host');

  host.style.cssText = `position:fixed;top:0;left:-12000px;width:${ARTIFACT_PICTURE_WIDTH}px`;
  const kit = document.createElement('style');
  const body = document.createElement('div');

  kit.textContent = `:host{display:block;color-scheme:dark;background:var(--background);${tokens}}${ARTIFACT_KIT.replace('html{', ':host{').replace('body{margin:0}', '')}`;
  body.append(...artifactPictureNodes(fixed));
  shadow.append(kit, body);
  document.body.append(host);

  try {
    await document.fonts.ready;
    const { domToPng } = await import('modern-screenshot');

    return await domToPng(host, { backgroundColor: styles.getPropertyValue('--background').trim() || '#0b0b0c', scale: 1 });
  } catch {
    return null;
  } finally {
    host.remove();
  }
}

export function artifactWhen(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60_000);

  if (minutes < 1) {
    return 'just now';
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.round(minutes / 60);

  return hours < 24 ? `${hours} h ago` : new Date(at).toLocaleDateString();
}

export function artifactIsBlocks(spec: ArtifactSpec): spec is Extract<ArtifactSpec, { root: string }> {
  return Object.hasOwn(spec, 'root');
}

export function artifactIsHtml(spec: ArtifactSpec): spec is Extract<ArtifactSpec, { html: string }> {
  return Object.hasOwn(spec, 'html');
}

export function artifactIsBoard(spec: ArtifactSpec): spec is Extract<ArtifactSpec, { whiteboard: ArtifactBoard }> {
  return Object.hasOwn(spec, 'whiteboard');
}

export function artifactWho(by: string): string {
  return by === 'owner' ? 'You' : by;
}

export function artifactChartRows(rows: Record<string, string | number | null>[], x: string, series: { key: string }[]) {
  return rows.map((row, index) => {
    const label = String(row[x] ?? index + 1);

    return {
      key: `${index}-${label}`,
      label,
      axisLabel: label,
      values: Object.fromEntries(series.map((item) => [item.key, Number(row[item.key] ?? 0) || 0])),
    };
  });
}

export async function artifactMermaid(id: string, code: string): Promise<string | null> {
  const { default: mermaid } = await import('mermaid');

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    themeVariables: ARTIFACT_MERMAID_THEME,
    htmlLabels: false,
  });

  try {
    return (await mermaid.render(id, code)).svg;
  } catch {
    return null;
  }
}

export async function artifactBoardPicture({ elements, files }: Pick<Parameters<typeof exportToBlob>[0], 'elements' | 'files'>): Promise<string> {
  const { exportToBlob: boardToBlob } = await import('@excalidraw/excalidraw');

  const blob = await boardToBlob({
    elements,
    files,
    appState: { exportBackground: true, exportWithDarkMode: true, viewBackgroundColor: ARTIFACT_BOARD_BACKGROUND },
    mimeType: 'image/png',
    maxWidthOrHeight: ARTIFACT_BOARD_PICTURE_MAX,
  });

  return btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), (byte) => String.fromCodePoint(byte)).join(''));
}

export function artifactFrameScroller(frame: HTMLElement | null): HTMLElement | null {
  for (let node = frame?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);

    if (/auto|scroll/u.test(overflowY) && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }

  return null;
}

export function artifactSentiment(sentiment: 'good' | 'bad' | 'neutral' | undefined, trend: 'up' | 'down' | 'flat' | undefined): 'good' | 'bad' | 'neutral' {
  if (sentiment) {
    return sentiment;
  }

  if (trend === 'up') {
    return 'good';
  }

  return trend === 'down' ? 'bad' : 'neutral';
}

export const artifactLinkContext = createContext<(url: string) => void>(() => undefined);

export function artifactSuperseded(tools: BotToolCall[]): Set<string> {
  const latest = new Map<string, string>();

  tools.forEach((tool) => {
    const artifact = tool.status === 'done' && ARTIFACT_TOOL_NAME.test(tool.name) ? artifactToolOutput.safeParse(tool.output).data : undefined;

    if (artifact) {
      latest.set(artifact.id, tool.id);
    }
  });

  const kept = new Set(latest.values());

  return new Set(tools.filter((tool) => ARTIFACT_TOOL_NAME.test(tool.name) && !kept.has(tool.id)).map((tool) => tool.id));
}
