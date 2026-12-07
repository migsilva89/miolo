const BOT_COMPACT_SMALL_WINDOW = 512_000;

export function botCompactShare(contextWindow: number, compactAt: number | null): number {
  return compactAt ?? (contextWindow < BOT_COMPACT_SMALL_WINDOW ? 0.75 : 0.5);
}
