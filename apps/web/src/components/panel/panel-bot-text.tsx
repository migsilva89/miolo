import { useEffect, useRef, useState } from 'react';

const PANEL_TEXT_PAUSE_MS = 800;

interface PanelBotTextProps {
  value: string;
  multiline?: boolean;
  label: string;
  placeholder: string;
  className: string;
  onCommit: (value: string) => void;
}

export function PanelBotText({ value, multiline = false, label, placeholder, className, onCommit }: PanelBotTextProps) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<(() => void) | null>(null);

  if (value !== seen) {
    setSeen(value);
    setText(value);
  }

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }

    pending.current?.();
  }, []);

  const commit = (next: string) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    pending.current = null;

    if (next !== value) {
      onCommit(next);
    }
  };

  const shared = {
    'aria-label': label,
    className,
    placeholder,
    value: text,
    onBlur: () => commit(text),
  };

  const change = (next: string) => {
    setText(next);

    if (timer.current) {
      clearTimeout(timer.current);
    }

    pending.current = () => commit(next);
    timer.current = setTimeout(() => commit(next), PANEL_TEXT_PAUSE_MS);
  };

  return multiline ? (
    <textarea
      {...shared}
      onChange={(event) => change(event.target.value)}
    />
  ) : (
    <input
      {...shared}
      onChange={(event) => change(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') {
          return;
        }

        event.preventDefault();
        commit(text);
      }}
    />
  );
}
