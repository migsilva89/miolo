import { COLOR_BY_ID, ModuleIcon } from '@miolo/ui';
import { useModuleIcons } from '../../hooks/use-module-icons';
import styles from './chat-spaces.module.css';
import type { ChatSpaces as ChatSpacesType } from '../../types/chat.types';
import type { InstanceSummary } from '@miolo/contracts';
import type { CSSProperties } from 'react';

interface ChatSpacesProps {
  used: InstanceSummary[];
  spaces: ChatSpacesType;
}

export function ChatSpaces({ used, spaces }: ChatSpacesProps) {
  const icons = useModuleIcons();

  if (used.length === 0) {
    return null;
  }

  return (
    <div className={styles.spaces}>
      <span className={styles.label}>Used</span>
      {used.map((space) => {
        const colour = space.colour ?? space.bots.at(0)?.face.color;

        return (
          <button
            aria-pressed={spaces.shownId === space.id}
            className={styles.space}
            key={space.id}
            // SAFETY: React passes the custom property --space through style; CSSProperties only lacks its name.
            style={{ '--space': colour ? COLOR_BY_ID.get(colour)?.hex : undefined } as CSSProperties}
            title={`Show ${space.label}'s Board`}
            type="button"
            onClick={() => spaces.onShow(space.id)}
          >
            <i aria-hidden className={styles.dot} />
            {icons[space.module] ? (
              <ModuleIcon
                icon={icons[space.module] ?? null}
                name={space.label}
                size={13}
              />
            ) : null}
            {space.label}
          </button>
        );
      })}
    </div>
  );
}
