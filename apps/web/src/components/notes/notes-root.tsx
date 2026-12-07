import { Tooltip } from '@miolo/ui';
import { StickyNote } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import toolStyles from '../home/home-tools.module.css';
import { NotesWindow } from './notes-window';
import { notesQuickSend } from './notes.utils';

export function NotesRoot() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    void rpc.system.info().then((info) => notesQuickSend({ quickNote: { do: 'settings', settings: info.quickNote } }), () => undefined);
  }, []);

  return (
    <>
      <Tooltip content="Notes" side="bottom">
        <button
          aria-label="Notes"
          className={toolStyles.tool}
          data-on={isOpen || undefined}
          type="button"
          onClick={() => setIsOpen((current) => !current)}
        ><StickyNote size={16} /></button>
      </Tooltip>
      {isOpen ? <NotesWindow onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}
