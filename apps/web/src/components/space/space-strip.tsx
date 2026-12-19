import { ModuleIcon, Tooltip } from '@miolo/ui';
import { Ellipsis } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import styles from './space-strip.module.css';
import { spaceKeyName, spaceSwitchKeyName } from './space.utils';
import type { InstanceSummary } from '@miolo/contracts';

const SPACE_STRIP_CHIP = 32;

interface SpaceStripProps {
  spaces: InstanceSummary[];
  currentId: string;
  icons: Partial<Record<string, string>>;
  onSpace: (instanceId: string) => void;
  onMore: () => void;
}

export function SpaceStrip({ spaces, currentId, icons, onSpace, onMore }: SpaceStripProps) {
  const root = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(0);

  useEffect(() => {
    const node = root.current;

    if (!node) {
      return;
    }

    const measure = new ResizeObserver(() => setFits(Math.floor(node.clientWidth / SPACE_STRIP_CHIP)));

    measure.observe(node);

    return () => measure.disconnect();
  }, []);

  const shown = spaces.length > fits ? Math.max(fits - 1, 0) : fits;

  return (
    <div className={styles.strip} ref={root}>
      {spaces.slice(0, shown).map((space, index) => (
        <Tooltip
          content={index < 9 ? `${space.label} · ${spaceKeyName(index + 1)}` : space.label}
          key={space.id}
          side="bottom"
        >
          <button
            aria-label={space.label}
            aria-pressed={space.id === currentId}
            className={styles.chip}
            type="button"
            onClick={() => onSpace(space.id)}
          >
            <ModuleIcon
              icon={icons[space.module] ?? null}
              name={space.label}
              size={16}
            />
            {space.bots.some((bot) => bot.asking) ? <span aria-hidden="true" className={styles.asking} /> : null}
          </button>
        </Tooltip>
      ))}
      {shown < spaces.length ? (
        <Tooltip content={`Every space and bot · ${spaceSwitchKeyName()}`} side="bottom">
          <button
            aria-label="Every space and bot"
            className={styles.chip}
            type="button"
            onClick={onMore}
          ><Ellipsis size={15} /></button>
        </Tooltip>
      ) : null}
    </div>
  );
}
