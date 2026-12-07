import { BROWSER_LINK_EVENT } from '@miolo/contracts';
import Electrobun from 'electrobun/main';
import { z } from 'zod';
import type { BrowserWindow } from 'electrobun/main';

const windowPopupEvent = z.object({
  data: z.object({ detail: z.union([z.string(), z.object({ url: z.string() }).transform(({ url }) => url)]).pipe(z.string().regex(/^https?:/iu)) }),
});

export function windowPopupWatch(view: BrowserWindow['webview']) {
  Electrobun.events.on(`new-window-open-${view.id}`, (event: unknown) => {
    const url = windowPopupEvent.safeParse(event).data?.data.detail;

    if (!url) {
      return;
    }

    view.executeJavascript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(BROWSER_LINK_EVENT)}, { detail: ${JSON.stringify(url)} }))`);
  });
}
