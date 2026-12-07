import { Button, Tooltip } from '@miolo/ui';
import { Maximize2, Minimize2, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useSpaceTerminal } from '../../hooks/use-space-terminal';
import { TerminalView } from './terminal-view';
import styles from './terminal.module.css';

interface TerminalStripProps {
  instanceId: string;
  isExpanded: boolean;
  onExpand: () => void;
  onClose: () => void;
}

export function TerminalStrip({ instanceId, isExpanded, onExpand, onClose }: TerminalStripProps) {
  const { terminals, active, failure, choose, add, isBusy, close } = useSpaceTerminal(instanceId);
  const [asking, setAsking] = useState<string | null>(null);
  const ExpandIcon = isExpanded ? Minimize2 : Maximize2;
  const askingTitle = terminals.find((terminal) => terminal.id === asking)?.title;

  const shut = async (terminalId: string) => {
    if (await isBusy(terminalId)) {
      setAsking(terminalId);

      return;
    }

    await close(terminalId);
  };

  return (
    <section aria-label="Terminal" className={styles.strip}>
      <div className={styles.bar}>
        <div
          aria-label="Terminals"
          className={styles.tabs}
          role="tablist"
        >
          {terminals.map((terminal) => (
            <span
              aria-selected={terminal.id === active?.id}
              className={styles.tab}
              key={terminal.id}
              role="tab"
              tabIndex={0}
              onClick={() => choose(terminal.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  choose(terminal.id);
                }
              }}
            >
              Terminal
              <span className={styles.folder}>{terminal.title}</span>
              <button
                aria-label={`Close the terminal in ${terminal.title}`}
                className={styles.tabClose}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void shut(terminal.id);
                }}
              ><X size={12} /></button>
            </span>
          ))}
          <Tooltip content="New terminal">
            <button
              aria-label="New terminal"
              className={styles.tool}
              type="button"
              onClick={() => void add()}
            ><Plus size={15} /></button>
          </Tooltip>
        </div>
        <span className={styles.grow} />
        <Tooltip content={isExpanded ? 'Back to its strip' : 'Fill the side'}>
          <button
            aria-label={isExpanded ? 'Back to its strip' : 'Fill the side'}
            className={styles.tool}
            type="button"
            onClick={onExpand}
          ><ExpandIcon size={14} /></button>
        </Tooltip>
        <Tooltip content="Hide (they keep running)">
          <button
            aria-label="Hide the terminal"
            className={styles.tool}
            type="button"
            onClick={onClose}
          ><X size={15} /></button>
        </Tooltip>
      </div>
      {asking ? (
        <div className={styles.ask} role="alertdialog">
          <span className={styles.askText}>A command is still running in {askingTitle ?? 'this terminal'}. Close it anyway?</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setAsking(null)}
          >Keep</Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              void close(asking);
              setAsking(null);
            }}
          >Close</Button>
        </div>
      ) : null}
      {failure ? <p className={styles.failure}>{failure}</p> : null}
      {active ? <TerminalView key={active.id} terminalId={active.id} /> : null}
      {terminals.length === 0 && !failure ? (
        <div className={styles.none}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void add()}
          >Open a terminal</Button>
        </div>
      ) : null}
    </section>
  );
}
