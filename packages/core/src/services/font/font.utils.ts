import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fontUnicode } from '../../types/font.types';
import { FONT_DIR, FONT_SET, FONT_STYLESHEET, FONT_SUBSETS } from './font.constants';
import type { FontFamily, FontFile } from '../../types/font.types';

function fontPackage(font: FontFamily): string {
  return dirname(fileURLToPath(font.package()));
}

function fontRanges(font: FontFamily): Record<string, string> {
  return fontUnicode.parse(JSON.parse(readFileSync(join(fontPackage(font), 'unicode.json'), 'utf8')));
}

function fontFaces({ id, weights, italic = [] }: FontFamily, ranges: Record<string, string>) {
  const subsets = FONT_SUBSETS.filter((subset) => Object.hasOwn(ranges, subset));

  return [
    ...weights.map((weight) => ({ weight, style: 'normal' })),
    ...italic.map((weight) => ({ weight, style: 'italic' })),
  ].flatMap(({ weight, style }) => subsets.map((subset) => ({ subset, weight, style, file: `${subset}-${weight}-${style}.woff2`, source: `${id}-${subset}-${weight}-${style}.woff2` })));
}

export function fontFiles(): FontFile[] {
  return FONT_SET.flatMap((font) => {
    const dir = join(fontPackage(font), 'files');

    return fontFaces(font, fontRanges(font)).map(({ file, source }) => ({ name: `${FONT_DIR}/${font.id}/${file}`, path: join(dir, source) }));
  });
}

export function fontStylesheet() {
  const rules = FONT_SET.flatMap((font) => {
    const ranges = fontRanges(font);

    return fontFaces(font, ranges).map(({ subset, weight, style, file }) => [
      '@font-face{',
      `font-family:'${font.family}';font-style:${style};font-weight:${weight};font-display:swap;`,
      `src:url(${font.id}/${file}) format('woff2');`,
      `unicode-range:${ranges[subset] ?? ''}}`,
    ].join(''));
  });

  return { name: `${FONT_DIR}/${FONT_STYLESHEET}`, text: `${rules.join('\n')}\n` };
}
