import styles from './board.module.css';

const HELLO_ICONS = {
  mail: 'M2.5 4.5h11v7h-11z M2.5 4.5l5.5 4 5.5-4',
  jira: 'M2.5 2.5h11v11h-11z M5.5 5v5 M8 5v3 M10.5 5v6',
  money: 'M2.5 4.5h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-10z M2.5 4.5l8-2v2 M11 8.5h1',
  servers: 'M2.5 2.5h11v4.5h-11z M2.5 9h11v4.5h-11z M5 4.75h.01 M5 11.25h.01',
  repeat: 'M3 6.5a4 4 0 0 1 7-2.5l1.5 1.5 M11.5 2.5v3h-3 M13 9.5a4 4 0 0 1-7 2.5l-1.5-1.5 M4.5 13.5v-3h3',
  alert: 'M8 2.5l6 10.5h-12z M8 6.5v3 M8 11.5h.01',
  spark: 'M8 2v3 M8 11v3 M2 8h3 M11 8h3 M4 4l2 2 M10 10l2 2 M12 4l-2 2 M6 10l-2 2',
} as const;

export function BoardIcon({ kind }: { kind: keyof typeof HELLO_ICONS }) {
  return (
    <svg
      aria-hidden="true"
      className={styles.svg}
      viewBox="0 0 16 16"
    ><path d={HELLO_ICONS[kind]} /></svg>
  );
}
