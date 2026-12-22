import { moduleIconHasColours, moduleIconInk } from './module-icon.utils';

interface ModuleIconProps {
  icon: string | null;
  name: string;
  size?: number;
}

export function ModuleIcon({ icon, name, size = 18 }: ModuleIconProps) {
  if (icon?.trimStart().startsWith('<svg')) {
    const hasColours = moduleIconHasColours(icon);
    const image = `url("data:image/svg+xml;utf8,${encodeURIComponent(hasColours ? moduleIconInk(icon) : icon)}") center / contain no-repeat`;
    const paint = hasColours ? { background: image } : { background: 'currentColor', mask: image, WebkitMask: image };

    return (
      <span
        aria-hidden="true"
        style={{ display: 'inline-block', width: size, height: size, ...paint }}
      />
    );
  }

  return <span aria-hidden="true" style={{ fontSize: size, lineHeight: 1 }}>{icon ?? name.slice(0, 1)}</span>;
}
