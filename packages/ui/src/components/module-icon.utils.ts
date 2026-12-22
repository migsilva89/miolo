const MODULE_ICON_PAINT = /(?:^|[\s;"'{])(?:fill|stroke|stop-color|flood-color|lighting-color|color)\s*(?:=\s*["']|:)\s*([^"';}]+)/giu;

const MODULE_ICON_NO_COLOUR = /^(?:none|currentcolor|transparent|inherit|url\()/iu;

export function moduleIconHasColours(svg: string): boolean {
  const painted = svg.replaceAll(/<mask\b[\s\S]*?<\/mask>/giu, '');

  return /<image\b/iu.test(painted) || [...painted.matchAll(MODULE_ICON_PAINT)].some(([, paint = '']) => !MODULE_ICON_NO_COLOUR.test(paint));
}

export function moduleIconInk(svg: string): string {
  const root = /<svg\b[^>]*>/iu.exec(svg)?.[0] ?? '';
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--foreground').trim();

  return ink === '' || /\scolor\s*=/iu.test(root) ? svg : svg.replace(/<svg\b/iu, `<svg color="${ink}"`);
}
