/** Chart series take the shared palette (--series-1 to --series-4), then the tones, then neutral steps, so each line or slice has its own colour. */
const TONES = ["--tone-sky", "--tone-amber", "--tone-rose", "--tone-teal", "--tone-orchid"];
const NEUTRAL = [56, 42, 32];

export const seriesColor = (index: number) => {
  if (index < 4) return `var(--series-${index + 1})`;
  if (index < 4 + TONES.length) return `var(${TONES[index - 4]})`;

  return `color-mix(in oklab, var(--foreground) ${NEUTRAL[(index - 4 - TONES.length) % NEUTRAL.length]}%, var(--surface))`;
};
