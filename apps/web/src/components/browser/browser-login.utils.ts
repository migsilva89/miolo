import { loginList, windowText } from '@miolo/contracts';
import { BROWSER_HOME } from './browser.constants';
import type { InstanceSummary, LoginList, LoginMessage } from '@miolo/contracts';

export async function browserLoginTell(login: LoginMessage['login']): Promise<string | null> {
  return windowText.parse(await window.mioloWindow?.tell({ login }).catch(() => 'failed'));
}

export async function browserLoginList(): Promise<LoginList | null> {
  return loginList.safeParse(await window.mioloWindow?.tell({ login: { do: 'list' } }).catch(() => null)).data ?? null;
}

export function browserLoginSpaces(spaces: string[], instances: InstanceSummary[]): string {
  return spaces
    .flatMap((space) => (space === BROWSER_HOME ? 'Home' : instances.find(({ id }) => id === space)?.label ?? []))
    .join(', ');
}

export function browserLoginName(user: string): string {
  return user || 'the saved password';
}
