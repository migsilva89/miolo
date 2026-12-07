import { ErrorBoundary } from 'react-error-boundary';
import styles from './module-boundary.module.css';
import type { ReactNode } from 'react';

interface ModuleBoundaryProps {
  module: string;
  children: ReactNode;
}

export function ModuleBoundary({ module, children }: ModuleBoundaryProps) {
  return (
    <ErrorBoundary fallback={<p className={styles.failure}>{module} could not draw this.</p>}>
      {children}
    </ErrorBoundary>
  );
}
