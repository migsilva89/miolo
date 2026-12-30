import { windowText } from '@miolo/contracts';
import type { BrowserDoMessage } from '@miolo/contracts';

export async function browserDo(request: BrowserDoMessage['browserDo']): Promise<string | null> {
  return windowText.parse(await window.mioloWindow?.tell({ browserDo: request }).catch(() => null));
}
