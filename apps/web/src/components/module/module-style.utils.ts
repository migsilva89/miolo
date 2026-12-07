import type { ModuleStyleCopied } from '../../types/module.types';

function moduleStyleMatches(root: HTMLElement, selector: string): boolean {
  try {
    return root.matches(selector);
  } catch {
    return false;
  }
}

function moduleStyleVisit(root: HTMLElement, rules: CSSRuleList, names: Set<string>) {
  for (const rule of rules) {
    if (rule instanceof CSSStyleRule && moduleStyleMatches(root, rule.selectorText)) {
      [...rule.style].filter((name) => name.startsWith('--')).forEach((name) => names.add(name));
    }

    if (rule instanceof CSSGroupingRule) {
      moduleStyleVisit(root, rule.cssRules, names);
    }
  }
}

function moduleStyleNames(root: HTMLElement): string[] {
  const names = new Set<string>();

  for (const sheet of document.styleSheets) {
    try {
      moduleStyleVisit(root, sheet.cssRules, names);
    } catch {
      continue;
    }
  }

  [...root.style].filter((name) => name.startsWith('--')).forEach((name) => names.add(name));

  return [...names];
}

export function moduleStyleCopy(host: HTMLElement | null, portal: HTMLElement, known: ModuleStyleCopied): ModuleStyleCopied {
  const root = host?.querySelector<HTMLElement>('[data-style]') ?? null;

  if (!root) {
    known.names.forEach((name) => portal.style.removeProperty(name));
    delete portal.dataset.style;

    return { key: '', names: [] };
  }

  const key = [root.dataset.style, root.className, root.getAttribute('style') ?? '', document.styleSheets.length].join('|');
  const names = key === known.key ? known.names : moduleStyleNames(root);
  const computed = getComputedStyle(root);

  known.names.filter((name) => !names.includes(name)).forEach((name) => portal.style.removeProperty(name));
  names.forEach((name) => portal.style.setProperty(name, computed.getPropertyValue(name)));
  portal.dataset.style = root.dataset.style ?? '';

  return { key, names };
}
