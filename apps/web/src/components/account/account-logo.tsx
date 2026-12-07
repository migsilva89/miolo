import styles from './account.module.css';

interface AccountLogoProps {
  icon: string;
  isLarge?: boolean;
}

export function AccountLogo({ icon, isLarge = false }: AccountLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.logo} ${isLarge ? styles.logoLarge : ''}`}
      dangerouslySetInnerHTML={{ __html: icon }}
    />
  );
}
