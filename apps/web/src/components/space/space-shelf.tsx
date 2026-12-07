import styles from './space-shelf.module.css';

const SPACE_SHELF_TABS = [{ value: 'artifacts', label: 'Artifacts' }, { value: 'media', label: 'Media' }] as const;

interface SpaceShelfProps {
  shown: 'artifacts' | 'media';
  onShow: (shown: 'artifacts' | 'media') => void;
}

export function SpaceShelf({ shown, onShow }: SpaceShelfProps) {
  return (
    <div
      aria-label="Media & Artifacts"
      className={styles.tabs}
      role="tablist"
    >
      {SPACE_SHELF_TABS.map((tab) => (
        <button
          aria-selected={shown === tab.value}
          className={styles.tab}
          key={tab.value}
          role="tab"
          type="button"
          onClick={() => onShow(tab.value)}
        >{tab.label}</button>
      ))}
    </div>
  );
}
