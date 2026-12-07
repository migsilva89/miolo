import { domToPng } from 'modern-screenshot';
import type { ModuleLookRequest, ModuleLookResultInput } from '@miolo/contracts';

const SPACE_LOOK_ACT_MS = 1500;

const SPACE_LOOK_TABS = '[role="tab"], [role="radio"], [aria-pressed], [aria-selected], button, a';

const SPACE_LOOK_PRESSABLE = 'button, a, [role="button"], [role="tab"], [role="radio"], [role="option"], [role="menuitem"], [role="row"], tr, li, [tabindex]';

const SPACE_LOOK_OVERLAY = '[role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]';

function spaceLookText(node: Element): string {
  return node.textContent.replaceAll(/\s+/gu, ' ').trim().toLowerCase();
}

function spaceLookFind(scope: ParentNode, text: string, isTab: boolean): HTMLElement | null {
  const wanted = text.replaceAll(/\s+/gu, ' ').trim().toLowerCase();
  const found = [...scope.querySelectorAll<HTMLElement>(isTab ? SPACE_LOOK_TABS : SPACE_LOOK_PRESSABLE)];

  return found.find((node) => spaceLookText(node) === wanted)
    ?? found.find((node) => node.getAttribute('aria-label')?.trim().toLowerCase() === wanted)
    ?? found.find((node) => spaceLookText(node).includes(wanted))
    ?? null;
}

function spaceLookTabs(scope: ParentNode): string[] {
  return [...scope.querySelectorAll<HTMLElement>('[role="tab"], [role="radio"], [aria-pressed]')]
    .map((node) => spaceLookText(node))
    .filter(Boolean)
    .slice(0, 12);
}

function spaceLookPress(node: HTMLElement) {
  if (!node.hasAttribute('aria-haspopup')) {
    node.click();

    return;
  }

  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
    node.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      pointerType: 'mouse',
      isPrimary: true,
    }));
  }

  node.click();
}

export async function spaceLookWait(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function spaceLookPicture(node: HTMLElement, background: string): Promise<string | null> {
  const { width, height } = node.getBoundingClientRect();

  const data = width > 0 && height > 0 ? await domToPng(node, {
    backgroundColor: background,
    scale: 1,
    features: { fixSvgXmlDecode: false },
  }).catch(() => null) : null;

  return data && data.length > data.indexOf(',') + 1 ? data : null;
}

export async function spaceLookAct(request: NonNullable<ModuleLookRequest>, background: string): Promise<Pick<ModuleLookResultInput, 'pictures' | 'notes'>> {
  const board = document.querySelector<HTMLElement>('[data-look="board"]');
  const notes: string[] = [];

  if (!board) {
    return { pictures: [], notes: ['This space has no Board to look at.'] };
  }

  if (request.tab) {
    const tab = spaceLookFind(board, request.tab, true);

    if (tab) {
      spaceLookPress(tab);
      await spaceLookWait(SPACE_LOOK_ACT_MS);
      notes.push(`Opened the tab "${tab.textContent.trim()}".`);
    } else {
      const tabs = spaceLookTabs(board);

      notes.push(`No tab "${request.tab}" on the Board${tabs.length > 0 ? `; its tabs: ${tabs.join(', ')}` : ''}.`);
    }
  }

  const before = new Set(document.querySelectorAll(SPACE_LOOK_OVERLAY));
  const pressed = request.click ? spaceLookFind(board, request.click, false) : null;

  if (pressed) {
    spaceLookPress(pressed);
    await spaceLookWait(SPACE_LOOK_ACT_MS);
    notes.push(`Pressed "${request.click}".`);
  } else if (request.click) {
    notes.push(`Nothing on the Board says "${request.click}", so nothing was pressed.`);
  }

  const overlays = pressed ? [...document.querySelectorAll<HTMLElement>(SPACE_LOOK_OVERLAY)] : [];
  const opened = overlays.find((node) => !before.has(node) && !board.contains(node));
  const pictures: ModuleLookResultInput['pictures'] = [];
  const boardPicture = await spaceLookPicture(board, background);

  if (boardPicture) {
    pictures.push({ part: request.width === 'phone' ? 'phone' : 'board', data: boardPicture });
  }

  const overlayPicture = opened ? await spaceLookPicture(opened, background) : null;

  if (overlayPicture) {
    pictures.push({ part: 'overlay', data: overlayPicture });
    notes.push('The last picture is what it opened over the Board.');
  } else if (request.click) {
    notes.push('Nothing opened over the Board.');
  }

  return { pictures, notes };
}
