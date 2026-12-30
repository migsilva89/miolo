import { loginList, windowText } from '@miolo/contracts';
import type { LoginList, LoginMessage } from '@miolo/contracts';

export async function browserLoginTell(login: LoginMessage['login']): Promise<string | null> {
  return windowText.parse(await window.mioloWindow?.tell({ login }).catch(() => 'failed'));
}

export async function browserLoginList(): Promise<LoginList | null> {
  return loginList.safeParse(await window.mioloWindow?.tell({ login: { do: 'list' } }).catch(() => null)).data ?? null;
}

export function browserLoginName(user: string): string {
  return user || 'the saved password';
}
