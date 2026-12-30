import { BROWSER_SCRIPT_ELEMENTS, BROWSER_SCRIPT_ELEMENTS_MAX, BROWSER_SCRIPT_HREF_MAX, BROWSER_SCRIPT_TEXT_MAX, BROWSER_SETTLE_MS } from './browser.constants';
import type { BrowserAction } from '@miolo/contracts';

export function browserScriptRead(): string {
  return `(() => {
    const isShown = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);

      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    };
    document.querySelectorAll('[data-miolo-ref]').forEach((element) => element.removeAttribute('data-miolo-ref'));
    const elements = [...document.querySelectorAll(${JSON.stringify(BROWSER_SCRIPT_ELEMENTS)})].filter(isShown);
    return {
      title: document.title,
      address: location.href,
      elements: elements.slice(0, ${BROWSER_SCRIPT_ELEMENTS_MAX}).map((element, index) => {
        element.setAttribute('data-miolo-ref', String(index + 1));
        const isSecret = element.tagName === 'INPUT' && element.type === 'password';
        const label = element.tagName === 'SELECT'
          ? (element.getAttribute('aria-label') || element.labels?.[0]?.innerText || element.name || 'list') + ' = ' + (element.selectedOptions[0]?.label ?? '')
          : element.getAttribute('aria-label') || element.innerText || (isSecret ? '' : element.value) || element.getAttribute('placeholder') || element.getAttribute('title') || element.getAttribute('href') || '';
        const kind = element.getAttribute('role') || (element.tagName === 'INPUT' ? 'input:' + (element.type || 'text') : element.tagName.toLowerCase());
        const href = element.tagName === 'A' && element.href ? String(element.href).slice(0, ${BROWSER_SCRIPT_HREF_MAX}) : undefined;
        return { ref: index + 1, kind, label: label.trim().replace(/\\s+/g, ' ').slice(0, 80) + (isSecret && element.value ? ' (filled in)' : ''), href };
      }),
      text: (document.body?.innerText ?? '').replace(/\\n{3,}/g, '\\n\\n').slice(0, ${BROWSER_SCRIPT_TEXT_MAX}),
    };
  })()`;
}

function browserScriptElement(ref: number): string {
  return `(() => {
    const element = document.querySelector('[data-miolo-ref="${ref}"]');
    if (!element) throw new Error('No element ${ref} on this page: read the page again.');
    element.scrollIntoView({ block: 'center' });
    return element;
  })()`;
}

function browserScriptBody(input: BrowserAction): string {
  if (input.action === 'click') {
    return `${browserScriptElement(input.ref)}.click(); return { done: true };`;
  }

  if (input.action === 'type') {
    return `const element = ${browserScriptElement(input.ref)};
      const text = ${JSON.stringify(input.text)};
      element.focus();
      if (element.isContentEditable) {
        document.execCommand('selectAll');
        document.execCommand('insertText', false, text);
      } else {
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
        setter ? setter.call(element, text) : (element.value = text);
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return { done: true };`;
  }

  if (input.action === 'press') {
    return `const target = document.activeElement ?? document.body;
      const key = ${JSON.stringify(input.key)};
      const options = { key, code: key, bubbles: true, cancelable: true };
      const before = location.href;
      target.dispatchEvent(new KeyboardEvent('keydown', options));
      target.dispatchEvent(new KeyboardEvent('keypress', options));
      target.dispatchEvent(new KeyboardEvent('keyup', options));
      await new Promise((resolve) => setTimeout(resolve, ${BROWSER_SETTLE_MS}));
      if (key === 'Enter' && location.href === before && target.form) target.form.requestSubmit();
      return { done: true };`;
  }

  return `return ${browserScriptRead()};`;
}

export function browserScript(jobId: string, input: BrowserAction, sendToHost: string): string {
  return `(async () => {
    const send = (message) => ${sendToHost}({ mioloJob: ${JSON.stringify(jobId)}, ...message });
    try {
      const result = await (async () => { ${browserScriptBody(input)} })();
      send({ result, error: null });
    } catch (error) {
      send({ result: null, error: String(error?.message ?? error) });
    }
  })()`;
}

export function browserScriptSettle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, BROWSER_SETTLE_MS);
  });
}
