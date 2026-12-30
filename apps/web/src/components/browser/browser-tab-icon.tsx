import { Globe, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import styles from './browser-pane.module.css';

interface BrowserTabIconProps {
  icon: string | null;
  isLoading: boolean;
}

export function BrowserTabIcon({ icon, isLoading }: BrowserTabIconProps) {
  const [failed, setFailed] = useState<string | null>(null);

  if (isLoading) {
    return <LoaderCircle className={styles.loading} size={13} />;
  }

  if (!icon || icon === failed) {
    return <Globe size={13} />;
  }

  return (
    <img
      alt=""
      className={styles.icon}
      referrerPolicy="no-referrer"
      src={icon}
      onError={() => setFailed(icon)}
    />
  );
}
