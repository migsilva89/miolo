import styles from './dock.module.css';
import type { DockMenuItem, DockMenuSpot } from '../../types/dock.types';

interface DockMenuProps {
  spot: DockMenuSpot;
  items: DockMenuItem[];
  label: string;
}

export function DockMenu({ spot, items, label }: DockMenuProps) {
  return (
    <div
      aria-label={label}
      className={styles.menu}
      data-dock-hit=""
      role="menu"
      style={spot}
    >
      {items.length === 0 ? <p className={styles.empty}>Every bot is already here.</p> : null}
      {items.map((item) => (
        <button
          key={item.label}
          role="menuitem"
          type="button"
          onClick={item.onSelect}
        >{item.label}</button>
      ))}
    </div>
  );
}
