import { ipcRenderer } from 'electron';
import { WINDOW_LOGIN_CHANNEL } from './window.constants';
import type { WindowLoginFill, WindowLoginForm, WindowLoginSeen } from './window-login-types';

// Runs beside every page of a space's browser, in a world the page cannot reach. It tells the window that a page has a
// sign-in form and what was typed into it, and fills one only when the window says so.
const WINDOW_LOGIN_LOOK_MS = 250;

// How long after a bot's last touch a password stays hidden.
const WINDOW_LOGIN_GUARD_MS = 10_000;

const WINDOW_LOGIN_USER = /^(?:text|email|tel)$/u;

// Left on every password field, so a bot's reading of the page never shows its value, even after the page unmasks it.
const WINDOW_LOGIN_MARK = 'data-miolo-secret';

function windowLoginIsShown(field: HTMLElement): boolean {
  const { width, height } = field.getBoundingClientRect();

  return width > 0 && height > 0 && getComputedStyle(field).visibility !== 'hidden';
}

// A field that once hid what is typed stays a password field after the page's "show password" turns it into text.
const windowLoginSecrets = new Set<HTMLInputElement>();

function windowLoginPasswordFields(): HTMLInputElement[] {
  for (const field of document.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
    windowLoginSecrets.add(field);
    field.setAttribute(WINDOW_LOGIN_MARK, '');
  }

  for (const field of windowLoginSecrets) {
    if (!field.isConnected) {
      windowLoginSecrets.delete(field);
    }
  }

  return [...windowLoginSecrets].filter((field) => windowLoginIsShown(field) && !field.disabled);
}

// The password to use now: never a field that asks for a new one.
function windowLoginPasswordField(): HTMLInputElement | null {
  const fields = windowLoginPasswordFields().filter((field) => field.autocomplete !== 'new-password');

  return fields.find((field) => field.autocomplete === 'current-password') ?? fields.at(0) ?? null;
}

// The password worth keeping: the new one, where the page asks for both.
function windowLoginPasswordKept(): HTMLInputElement | null {
  return windowLoginPasswordFields().find((field) => field.autocomplete === 'new-password') ?? windowLoginPasswordField();
}

// Without a password field, an email box counts only where the page says it is for signing in: a newsletter has one too.
function windowLoginIsStep(field: HTMLInputElement): boolean {
  return field.autocomplete.includes('username') || (field.type === 'email' && /log-?in|sign-?in|auth|account/iu.test(location.href));
}

function windowLoginUserField(password: HTMLInputElement | null): HTMLInputElement | null {
  const fields = [...(password?.form ?? document).querySelectorAll<HTMLInputElement>('input')].filter((field) => (
    WINDOW_LOGIN_USER.test(field.type) && !windowLoginSecrets.has(field)
  ));

  if (!password) {
    return fields.find((field) => windowLoginIsStep(field) && windowLoginIsShown(field)) ?? null;
  }

  const named = fields.find((field) => /username|email/u.test(field.autocomplete));
  const before = fields.filter((field) => field.compareDocumentPosition(password) & Node.DOCUMENT_POSITION_FOLLOWING);

  return named ?? before.at(-1) ?? null;
}

function windowLoginTell(seen: WindowLoginSeen): void {
  ipcRenderer.send(WINDOW_LOGIN_CHANNEL, seen);
}

const windowLoginState: { form: WindowLoginForm | null; looking: ReturnType<typeof setTimeout> | undefined; guardedUntil: number } = {
  form: null,
  looking: undefined,
  guardedUntil: 0,
};

function windowLoginForm(): WindowLoginForm {
  if (windowLoginPasswordField()) {
    return 'password';
  }

  if (windowLoginPasswordFields().length > 0) {
    return 'new';
  }

  return windowLoginUserField(null) ? 'user' : 'none';
}

function windowLoginLook(): void {
  windowLoginState.looking = undefined;

  const form = windowLoginForm();

  if (form !== windowLoginState.form) {
    windowLoginState.form = form;
    windowLoginTell({ do: 'form', form });
  }
}

function windowLoginLookSoon(): void {
  windowLoginState.looking ??= setTimeout(windowLoginLook, WINDOW_LOGIN_LOOK_MS);
}

function windowLoginSent(): void {
  const field = windowLoginPasswordKept();
  const user = windowLoginUserField(field)?.value.trim() ?? '';
  const password = field?.value ?? '';

  if (password || user) {
    windowLoginTell({
      do: 'sent',
      user,
      password,
    });
  }
}

function windowLoginType(field: HTMLInputElement, value: string): void {
  // Through the element's own setter, or a page built with React never hears of the change.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function windowLoginSend(field: HTMLInputElement): void {
  const { form } = field;
  const button = form?.querySelector<HTMLElement>('button[type="submit"], input[type="submit"], button:not([type])');

  if (button) {
    button.click();
  } else if (form) {
    form.requestSubmit();
  } else {
    for (const type of ['keydown', 'keypress', 'keyup']) {
      field.dispatchEvent(new KeyboardEvent(type, {
        key: 'Enter',
        code: 'Enter',
        bubbles: true,
      }));
    }
  }
}

const windowLoginFilled = new Set<HTMLInputElement>();

function windowLoginFill({ origin, user, password, isSent }: WindowLoginFill): void {
  if (location.origin !== origin) {
    return;
  }

  const field = windowLoginPasswordField();
  const name = windowLoginUserField(field);

  if (name && windowLoginIsShown(name)) {
    windowLoginType(name, user);
  }

  if (field) {
    windowLoginFilled.add(field);
    windowLoginType(field, password);
  }

  const last = field ?? name;

  if (last && isSent) {
    windowLoginSend(last);
  } else {
    last?.focus();
  }
}

function windowLoginHide(): void {
  if (Date.now() > windowLoginState.guardedUntil) {
    return;
  }

  // Only a field that shows: setting what is already set wakes the observer again, without end.
  for (const field of windowLoginPasswordFields().filter(({ type }) => type !== 'password')) {
    field.type = 'password';
  }
}

// A bot is about to use this page, or still is.
function windowLoginGuard(): void {
  for (const field of windowLoginFilled) {
    windowLoginType(field, '');
  }

  windowLoginFilled.clear();
  windowLoginState.guardedUntil = Date.now() + WINDOW_LOGIN_GUARD_MS;
  windowLoginHide();
  windowLoginTell({ do: 'guarded' });
}

ipcRenderer.on(WINDOW_LOGIN_CHANNEL, (_event, fill: WindowLoginFill | null) => {
  if (fill) {
    windowLoginFill(fill);
  } else {
    windowLoginGuard();
  }
});

window.addEventListener('submit', windowLoginSent, true);
window.addEventListener('keydown', (event) => {
  if (event.isTrusted && event.key === 'Enter' && event.target instanceof HTMLInputElement) {
    windowLoginSent();
  }
}, true);
window.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('button, [role="button"], input[type="submit"], input[type="button"]')) {
    windowLoginSent();
  }
}, true);

window.addEventListener('DOMContentLoaded', () => {
  windowLoginLook();
  new MutationObserver(() => {
    windowLoginHide();
    windowLoginLookSoon();
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['type', 'style', 'class', 'hidden', 'disabled'],
  });
});
