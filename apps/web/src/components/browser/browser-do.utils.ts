import { BROWSER_DO_EVENT, browserDoAnswer } from '@miolo/contracts';
import type * as BrowserTypes from '../../types/browser.types';

const browserDoPending = new Map<string, (value: string | null) => void>();

const browserDoState = new Map<'menu' | 'heard', string>();

function browserDoHear() {
  if (browserDoState.has('heard')) {
    return;
  }

  browserDoState.set('heard', 'yes');
  window.addEventListener(BROWSER_DO_EVENT, (event) => {
    const answer = browserDoAnswer.safeParse(event instanceof CustomEvent ? event.detail : null).data;
    const pending = answer ? browserDoPending.get(answer.id) : undefined;

    if (answer && pending) {
      browserDoPending.delete(answer.id);
      pending(answer.value);
    }
  });
}

export function browserDo(request: BrowserTypes.BrowserDoRequest): Promise<string | null> {
  if (!window.__electrobunSendToHost) {
    return Promise.resolve(null);
  }

  browserDoHear();
  const id = crypto.randomUUID();
  const menu = browserDoState.get('menu');

  if (request.do === 'menu') {
    if (menu) {
      browserDoPending.get(menu)?.(null);
      browserDoPending.delete(menu);
    }

    browserDoState.set('menu', id);
  }

  return new Promise((resolve) => {
    browserDoPending.set(id, resolve);
    window.__electrobunSendToHost?.({ browserDo: { ...request, id } });
  });
}
