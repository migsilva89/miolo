import { BROWSER_SCRIPT_ELEMENTS, BROWSER_SCRIPT_ELEMENTS_MAX, BROWSER_SCRIPT_HREF_MAX, BROWSER_SCRIPT_TEXT_MAX, BROWSER_SETTLE_MS } from './browser.constants';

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
        const isSecret = element.tagName === 'INPUT' && (element.type === 'password' || element.hasAttribute('data-miolo-secret'));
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

export function browserScriptSettle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, BROWSER_SETTLE_MS);
  });
}
