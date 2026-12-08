import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@miolo/ui';
import { ArrowUpRight, Coffee, Star } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { SETTINGS_COFFEE_URL, SETTINGS_GITHUB_URL } from '../settings/settings.constants';
import styles from './home-support.module.css';
import toolStyles from './home-tools.module.css';

const HOME_SUPPORT_WAYS = [
  { icon: Star, name: 'Star on GitHub', text: 'How other people find Miolo', url: SETTINGS_GITHUB_URL },
  { icon: Coffee, name: 'Buy me a coffee', text: 'Keeps the next release coming', url: SETTINGS_COFFEE_URL },
];

export function HomeSupport() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip content="Support Miolo" side="bottom">
        <PopoverTrigger asChild>
          <button
            aria-label="Support Miolo"
            className={`${toolStyles.tool} ${styles.star}`}
            data-on={isOpen || undefined}
            type="button"
          ><Star size={16} /></button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent
        align="end"
        aria-label="Support Miolo"
        className={styles.panel}
        side="bottom"
        sideOffset={10}
      >
        <span className={styles.title}>Miolo is free, and stays free</span>
        <span className={styles.text}>Two ways to help, both take a second.</span>
        {HOME_SUPPORT_WAYS.map((way) => (
          <button
            className={styles.way}
            key={way.name}
            type="button"
            onClick={() => {
              setIsOpen(false);
              void rpc.system.openUrl({ url: way.url }).catch(() => undefined);
            }}
          >
            <span className={styles.icon}><way.icon size={16} /></span>
            <span className={styles.wayText}>
              <span className={styles.wayName}>{way.name}</span>
              <span className={styles.wayAbout}>{way.text}</span>
            </span>
            <ArrowUpRight className={styles.arrow} size={15} />
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
