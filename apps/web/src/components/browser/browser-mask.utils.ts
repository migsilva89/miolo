import { BROWSER_MASK_DIALOGS, BROWSER_MASK_INSET, BROWSER_MASK_POPPER, BROWSER_MASK_ROW, BROWSER_MASK_TARGETS, BROWSER_RENDERER } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

const browserMaskParts: HTMLElement[] = [];

const browserMaskSeen = new WeakMap<BrowserTypes.BrowserTag, string>();

function browserMaskSurface(target: Element): Element {
  return target.matches(BROWSER_MASK_POPPER) ? target.firstElementChild ?? target : target;
}

function browserMaskRows(rect: DOMRect, cornerRadius: number): BrowserTypes.BrowserMaskRow[] {
  const radius = Math.min(cornerRadius, rect.width / 2, rect.height / 2);

  if (radius < 1) {
    return [{ x: rect.x, y: rect.y, width: rect.width, height: rect.height }];
  }

  const rows: BrowserTypes.BrowserMaskRow[] = [{ x: rect.x, y: rect.y + radius, width: rect.width, height: rect.height - 2 * radius }];

  for (let from = 0; from < radius; from += BROWSER_MASK_ROW) {
    const inset = radius - Math.sqrt(Math.max(0, radius ** 2 - (radius - from - BROWSER_MASK_ROW / 2) ** 2)) + BROWSER_MASK_INSET;
    const width = rect.width - 2 * inset;

    if (width > 0) {
      const top: BrowserTypes.BrowserMaskRow = {
        x: rect.x + inset,
        y: rect.y + from,
        width,
        height: BROWSER_MASK_ROW,
      };

      rows.push(top, { ...top, y: rect.bottom - from - BROWSER_MASK_ROW });
    }
  }

  return rows;
}

function browserMaskLayout(): string {
  const rows = [...document.querySelectorAll(BROWSER_MASK_TARGETS)].flatMap((target) => {
    const surface = browserMaskSurface(target);
    const rect = surface.getBoundingClientRect();

    return rect.width > 0 && rect.height > 0 ? browserMaskRows(rect, BROWSER_RENDERER === 'cef' ? Number.parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 0 : 0) : [];
  });

  while (browserMaskParts.length < rows.length) {
    const part = document.createElement('div');

    part.setAttribute('data-browser-mask-part', '');
    Object.assign(part.style, {
      position: 'fixed',
      visibility: 'hidden',
      pointerEvents: 'none',
    });
    document.body.append(part);
    browserMaskParts.push(part);
  }

  while (browserMaskParts.length > rows.length) {
    browserMaskParts.pop()?.remove();
  }

  rows.forEach((row, index) => Object.assign(browserMaskParts[index].style, {
    left: `${row.x}px`,
    top: `${row.y}px`,
    width: `${row.width}px`,
    height: `${row.height}px`,
  }));

  return rows.map((row) => `${row.x},${row.y},${row.width},${row.height}`).join(';');
}

export function browserMaskIsClear(slot: HTMLElement): boolean {
  if (slot.closest('[data-state="closed"]')) {
    return false;
  }

  return ![...document.querySelectorAll(BROWSER_MASK_DIALOGS)].some((dialog) => !dialog.contains(slot)
    && !dialog.closest(BROWSER_MASK_POPPER)
    && (slot.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
}

export function browserMaskSync(tag: BrowserTypes.BrowserTag) {
  const layout = browserMaskLayout();

  if (browserMaskSeen.get(tag) !== layout) {
    browserMaskSeen.set(tag, layout);
    tag.syncDimensions(true);
  }
}
