import { LOGIN_NOT_PICKED } from '@miolo/contracts';
import { ipcMain } from 'electron';
import { basename } from 'node:path';
import { windowCdpTab } from './window-cdp';
import { windowLoginPick } from './window-login-pick';
import {
  windowLoginIsAvailable,
  windowLoginIsNever,
  windowLoginList,
  windowLoginNever,
  windowLoginPassword,
  windowLoginRemove,
  windowLoginSave,
  windowLoginUsed,
  windowLoginUsers,
} from './window-login-store';
import { windowPageWasPressed } from './window-page';
import { WINDOW_LOGIN_CHANNEL } from './window.constants';
import type { WindowLoginFill, WindowLoginForm, WindowLoginSeen } from './window-login-types';
import type * as ContractsTypes from '@miolo/contracts';
import type { BrowserWindow, WebContents } from 'electron';

// A failed sign-in often shows an empty page for a moment before its form comes back, so the question waits this long.
const WINDOW_LOGIN_GONE_MS = 1200;

const WINDOW_LOGIN_SENT_MS = 60_000;

const WINDOW_LOGIN_USER_MS = 5 * 60_000;

const WINDOW_LOGIN_ANSWER_MS = 15_000;

const WINDOW_LOGIN_GUARD_MS = 500;

interface WindowLoginTab {
  form: WindowLoginForm;
  typed: { user: string; at: number } | null;
  sent: { origin: string; user: string; password: string; at: number } | null;
  // The sign-in form came back after a password was sent.
  isBack: boolean;
  // A sign-in the owner pressed whose password is asked for on the next page.
  next: { origin: string; user: string; at: number } | null;
  skipped: string | null;
  isFilled: boolean;
  isGuarded: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
  heard: Set<() => void>;
}

type WindowLoginTell = (contents: WebContents, tab: ContractsTypes.BrowserTabEvent['tab']) => void;

const windowLoginTabs = new Map<number, WindowLoginTab>();

// Only a page that came over https, or from this computer, is offered a password or has one saved.
function windowLoginOrigin(address: string): string | null {
  const url = URL.canParse(address) ? new URL(address) : null;
  const isSafe = url?.protocol === 'https:' || (url?.protocol === 'http:' && /^(?:localhost|127\.0\.0\.1|\[::1\])$/u.test(url.hostname));

  return url && isSafe ? url.origin : null;
}

// Every space's browser keeps its data in a folder of its own, whose name says which space it is.
function windowLoginSpace(contents: WebContents): string {
  return basename(contents.session.storagePath ?? '');
}

function windowLoginTab(contents: WebContents): WindowLoginTab {
  const known = windowLoginTabs.get(contents.id);

  if (known) {
    return known;
  }

  const tab: WindowLoginTab = {
    form: 'none',
    typed: null,
    sent: null,
    isBack: false,
    next: null,
    skipped: null,
    isFilled: false,
    isGuarded: false,
    timer: undefined,
    heard: new Set(),
  };

  windowLoginTabs.set(contents.id, tab);
  contents.once('destroyed', () => {
    clearTimeout(tab.timer);
    windowLoginTabs.delete(contents.id);
  });

  return tab;
}

function windowLoginIsAsked(tab: WindowLoginTab): boolean {
  return tab.form === 'password' || tab.form === 'new';
}

async function windowLoginOfferSave({ origin, user, password }: NonNullable<WindowLoginTab['sent']>, space: string): Promise<ContractsTypes.LoginOffer | null> {
  const isKnown = windowLoginUsers(origin, space).includes(user);

  if (windowLoginIsNever(origin) || !await windowLoginIsAvailable() || (isKnown && await windowLoginPassword(origin, user) === password)) {
    return null;
  }

  return {
    kind: 'save',
    host: new URL(origin).host,
    user,
    isChange: isKnown,
  };
}

function windowLoginOfferFill(contents: WebContents, tab: WindowLoginTab): ContractsTypes.LoginOffer | null {
  const origin = windowLoginOrigin(contents.getURL());

  if (!origin || tab.skipped === origin || (tab.form !== 'password' && tab.form !== 'user')) {
    return null;
  }

  const users = windowLoginUsers(origin, windowLoginSpace(contents));

  return users.length > 0 ? { kind: 'fill', host: new URL(origin).host, users } : null;
}

async function windowLoginFill(contents: WebContents, tab: WindowLoginTab, fill: Pick<WindowLoginFill, 'origin' | 'user' | 'isSent'>): Promise<boolean> {
  const password = await windowLoginPassword(fill.origin, fill.user);

  // Looked at after the wait: the page may have gone somewhere else meanwhile.
  if (password === null || contents.isDestroyed() || windowLoginOrigin(contents.getURL()) !== fill.origin) {
    return false;
  }

  tab.isFilled = true;
  tab.next = fill.isSent && tab.form === 'user' ? { origin: fill.origin, user: fill.user, at: Date.now() } : null;
  contents.mainFrame.send(WINDOW_LOGIN_CHANNEL, { ...fill, password } satisfies WindowLoginFill);
  windowLoginUsed(fill.origin, fill.user, windowLoginSpace(contents));

  return true;
}

function windowLoginSafely(run: Promise<void>): void {
  void run.catch((error: unknown) => console.error('[window] The saved passwords could not be read:', error instanceof Error ? error.message : 'unknown'));
}

async function windowLoginAskSave(contents: WebContents, tab: WindowLoginTab, sent: NonNullable<WindowLoginTab['sent']>, tell: WindowLoginTell): Promise<void> {
  const offer = Date.now() - sent.at < WINDOW_LOGIN_SENT_MS ? await windowLoginOfferSave(sent, windowLoginSpace(contents)) : null;

  // Another form came, or the tab went, while the key store answered.
  if (tab.sent !== sent || contents.isDestroyed()) {
    return;
  }

  tab.sent = offer ? sent : null;
  tell(contents, { do: 'login', offer: offer ?? windowLoginOfferFill(contents, tab) });
}

async function windowLoginFormSeen(contents: WebContents, tab: WindowLoginTab, form: WindowLoginForm, tell: WindowLoginTell): Promise<void> {
  tab.form = form;
  clearTimeout(tab.timer);

  const { next, sent } = tab;

  if (form === 'password' && next) {
    tab.next = null;

    if (Date.now() - next.at < WINDOW_LOGIN_ANSWER_MS && await windowLoginFill(contents, tab, {
      origin: next.origin,
      user: next.user,
      isSent: true,
    })) {
      return;
    }
  }

  // The form is back: the site did not take what was typed, so there is nothing worth keeping.
  if (windowLoginIsAsked(tab)) {
    tab.isBack = true;
    tab.sent = null;
  }

  if (!windowLoginIsAsked(tab) && sent) {
    tab.timer = setTimeout(() => {
      windowLoginSafely(windowLoginAskSave(contents, tab, sent, tell));
    }, WINDOW_LOGIN_GONE_MS);
  }

  tell(contents, { do: 'login', offer: windowLoginOfferFill(contents, tab) });
}

function windowLoginSentSeen(tab: WindowLoginTab, origin: string, user: string, password: string): void {
  const typed = tab.typed && Date.now() - tab.typed.at < WINDOW_LOGIN_USER_MS ? tab.typed.user : '';
  const name = user || typed;

  if (name) {
    tab.typed = { user: name, at: Date.now() };
  }

  if (password) {
    tab.sent = {
      origin,
      user: name,
      password,
      at: Date.now(),
    };
  }
}

export function windowLoginWatch(tell: WindowLoginTell): void {
  ipcMain.on(WINDOW_LOGIN_CHANNEL, (event, seen: WindowLoginSeen) => {
    const { sender, senderFrame } = event;

    if (!windowCdpTab(sender.id) || !senderFrame || senderFrame !== sender.mainFrame) {
      return;
    }

    const tab = windowLoginTab(sender);
    const origin = windowLoginOrigin(senderFrame.url);

    if (seen.do === 'form') {
      windowLoginSafely(windowLoginFormSeen(sender, tab, seen.form, tell));
    } else if (seen.do === 'sent' && origin) {
      windowLoginSentSeen(tab, origin, seen.user, seen.password);
    } else if (seen.do === 'guarded') {
      tab.isGuarded = true;
    }

    for (const hear of tab.heard) {
      hear();
    }
  });
}

// Waits for the page to say something that makes it true, or for the time to run out.
async function windowLoginUntil(tab: WindowLoginTab, ms: number, isDone: () => boolean): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<null>();

  const windowLoginHeard = () => {
    if (isDone()) {
      resolve(null);
    }
  };

  const timer = setTimeout(() => resolve(null), ms);

  tab.heard.add(windowLoginHeard);
  windowLoginHeard();
  await promise;
  clearTimeout(timer);
  tab.heard.delete(windowLoginHeard);
}

// Before a bot touches a tab with a password on it: what Miolo filled in and was never sent is taken out again, and a
// password the page shows is hidden. A bot could otherwise press "show password" and take a picture.
export async function windowLoginGuard(webviewId: number): Promise<void> {
  const contents = windowCdpTab(webviewId);
  const tab = windowLoginTabs.get(webviewId);

  if (!contents || !tab || !(tab.isFilled || windowLoginIsAsked(tab))) {
    return;
  }

  Object.assign(tab, {
    isFilled: false,
    isGuarded: false,
    next: null,
  });
  contents.mainFrame.send(WINDOW_LOGIN_CHANNEL, null);
  await windowLoginUntil(tab, WINDOW_LOGIN_GUARD_MS, () => tab.isGuarded);
}

async function windowLoginSignIn(contents: WebContents, tab: WindowLoginTab, origin: string, user: string): Promise<string | null> {
  const isOver = () => tab.isBack || (tab.form === 'none' && tab.next === null);

  tab.isBack = false;

  if (!await windowLoginFill(contents, tab, {
    origin,
    user,
    isSent: true,
  })) {
    return 'gone';
  }

  await windowLoginUntil(tab, WINDOW_LOGIN_ANSWER_MS, isOver);
  // An empty page may only be the moment before the form comes back.
  await windowLoginUntil(tab, WINDOW_LOGIN_GONE_MS, () => tab.isBack);

  return isOver() && tab.form === 'none' ? null : 'refused';
}

async function windowLoginTabAsked(windowMain: BrowserWindow, message: Extract<ContractsTypes.LoginMessage['login'], { webviewId: number }>, tell: WindowLoginTell): Promise<string | null> {
  const contents = windowCdpTab(message.webviewId);

  if (!contents) {
    return 'gone';
  }

  const tab = windowLoginTab(contents);
  const origin = windowLoginOrigin(contents.getURL());
  const { sent } = tab;

  if (message.do === 'fill') {
    if (!origin) {
      return 'gone';
    }

    const user = await windowLoginPick(windowMain, new URL(origin).host, windowLoginUsers(origin, windowLoginSpace(contents)));

    if (user === null) {
      return LOGIN_NOT_PICKED;
    }

    if (contents.isDestroyed()) {
      return 'gone';
    }

    tell(contents, { do: 'login', offer: null });

    if (message.isSent) {
      return windowLoginSignIn(contents, tab, origin, user);
    }

    return await windowLoginFill(contents, tab, {
      origin,
      user,
      isSent: false,
    }) ? null : 'gone';
  }

  if (message.do === 'save' && sent) {
    await windowLoginSave(sent, windowLoginSpace(contents));
  }

  if (message.do === 'never' && sent) {
    windowLoginNever(sent.origin, true);
  }

  if (message.do === 'skip' && !sent) {
    tab.skipped = origin;
  }

  tab.sent = null;
  tell(contents, { do: 'login', offer: null });

  return null;
}

// Everything that uses or changes a saved password needs the owner's own click or key a moment before: a space's code
// runs in the same page, and it must not be able to press for them. Filling one in is asked once more, outside the page.
export async function windowLoginAsked(windowMain: BrowserWindow, message: ContractsTypes.LoginMessage['login'], tell: WindowLoginTell): Promise<ContractsTypes.WindowAnswer> {
  if (message.do === 'list') {
    return windowLoginList();
  }

  // A tab just made hears nothing until its page is there, so it asks once for what it missed.
  if (message.do === 'ask') {
    const contents = windowCdpTab(message.webviewId);

    if (contents) {
      tell(contents, { do: 'login', offer: windowLoginOfferFill(contents, windowLoginTab(contents)) });
    }

    return null;
  }

  if (!windowPageWasPressed()) {
    return 'not pressed';
  }

  if (message.do === 'remove') {
    windowLoginRemove(message.origin, message.user);
  } else if (message.do === 'allow') {
    windowLoginNever(message.origin, false);
  } else {
    return windowLoginTabAsked(windowMain, message, tell);
  }

  return null;
}
