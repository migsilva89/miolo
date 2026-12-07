import { Bot, House, Settings } from 'lucide-react';
import styles from './mobile-tabbar.module.css';
import type { MobileTab } from '../../types/mobile.types';

const MOBILE_TABS = [
  { tab: 'home', label: 'Home', Icon: House },
  { tab: 'bots', label: 'Bots', Icon: Bot },
  { tab: 'settings', label: 'Settings', Icon: Settings },
] as const;

interface MobileTabbarProps {
  tab: MobileTab;
  asking: number;
  onTab: (tab: MobileTab) => void;
}

export function MobileTabbar({ tab, asking, onTab }: MobileTabbarProps) {
  return (
    <nav aria-label="Sections" className={styles.bar}>
      {MOBILE_TABS.map(({ tab: each, label, Icon }) => (
        <button
          aria-current={each === tab ? 'page' : undefined}
          className={styles.tab}
          key={each}
          type="button"
          onClick={() => onTab(each)}
        >
          <span className={styles.icon}>
            <Icon size={21} />
            {each === 'bots' && asking > 0 ? <span className={styles.badge}>{asking}</span> : null}
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}
