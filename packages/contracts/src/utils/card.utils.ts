import type { CardChange, CardData } from '../types/card.types';

function cardMatches(item: CardData, match: Record<string, CardData>): boolean {
  return item instanceof Object && !Array.isArray(item) && Object.entries(match).every(([key, value]) => JSON.stringify(item[key]) === JSON.stringify(value));
}

function cardAt(data: CardData, keys: string[], change: (value: CardData | undefined) => CardData | undefined): CardData {
  if (!(data instanceof Object) || Array.isArray(data) || keys.length === 0) {
    return data;
  }

  const [key = '', ...rest] = keys;

  if (rest.length > 0 && !Object.hasOwn(data, key)) {
    return data;
  }

  const next = rest.length === 0 ? change(data[key]) : cardAt(data[key] ?? null, rest, change);

  return next === undefined || next === data[key] ? data : { ...data, [key]: next };
}

function cardChangeApply(data: CardData, change: CardChange): CardData {
  if (change.op === 'set') {
    return cardAt(data, change.path.split('.'), () => change.value);
  }

  return cardAt(data, change.list.split('.'), (list) => {
    if (!Array.isArray(list)) {
      return undefined;
    }

    if (change.op === 'remove') {
      return list.filter((item) => !cardMatches(item, change.match));
    }

    return list.some((item) => cardMatches(item, change.match))
      ? list.map((item) => (item instanceof Object && !Array.isArray(item) && cardMatches(item, change.match) ? { ...item, ...change.item } : item))
      : [...list, { ...change.match, ...change.item }];
  });
}

export function cardChangesApply(data: CardData, changes: CardChange[]): CardData {
  return changes.reduce(cardChangeApply, data);
}
