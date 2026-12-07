import { Box } from 'lucide-react';
import styles from './provider-logo.module.css';
import { PROVIDER_LOGOS } from './provider-logos';

interface ProviderLogoProps {
  providerId: string;
  size?: number;
}

export function ProviderLogo({ providerId, size = 16 }: ProviderLogoProps) {
  const logo = PROVIDER_LOGOS.get(providerId);

  if (!logo) {
    return (
      <Box
        aria-hidden="true"
        className={styles.fallback}
        size={size}
      />
    );
  }

  return (
    <svg
      aria-hidden="true"
      className={logo.mono ? styles.mono : undefined}
      dangerouslySetInnerHTML={{ __html: logo.body }}
      height={size}
      viewBox={logo.viewBox}
      width={size}
    />
  );
}
