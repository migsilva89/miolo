import { DropdownMenu } from '@miolo/ui';
import { Globe } from 'lucide-react';
import { useState } from 'react';
import { browserAddressHost } from './browser-address.utils';
import styles from './browser-pane.module.css';
import type { Bookmark } from '@miolo/contracts';

interface BrowserBookmarksProps {
  bookmarks: Bookmark[] | null;
  onOpen: (address: string, isNewTab: boolean) => void;
  onRename: (bookmark: Bookmark, title: string) => void;
  onMove: (bookmark: Bookmark, to: number) => void;
  onRemove: (bookmark: Bookmark) => void;
}

export function BrowserBookmarks({ bookmarks, onOpen, onRename, onMove, onRemove }: BrowserBookmarksProps) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  if (bookmarks === null || bookmarks.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Bookmarks"
      className={styles.bookmarks}
      role="toolbar"
    >
      {bookmarks.map((item, index) => (renaming?.id === item.id ? (
        <form
          key={item.id}
          onSubmit={(event) => {
            event.preventDefault();

            if (renaming.title.trim()) {
              onRename(item, renaming.title.trim());
            }

            setRenaming(null);
          }}
        >
          <input
            data-menu-focus
            aria-label={`Rename ${item.title}`}
            className={styles.bookmarkRename}
            value={renaming.title}
            onBlur={() => setRenaming(null)}
            onChange={(event) => setRenaming({ id: item.id, title: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setRenaming(null);
              }
            }}
          />
        </form>
      ) : (
        <DropdownMenu
          align="start"
          items={[
            { label: 'Open in a new tab', onSelect: () => onOpen(item.address, true) },
            { label: 'Rename', keepsFocus: true, onSelect: () => setRenaming({ id: item.id, title: item.title }) },
            { label: 'Remove', destructive: true, onSelect: () => onRemove(item) },
          ]}
          key={item.id}
          label={item.title}
          open={menuId === item.id}
          trigger={(
            <button
              draggable
              className={styles.bookmark}
              data-dragged={draggedId === item.id || undefined}
              title={item.address}
              type="button"
              onClick={(event) => {
                event.preventDefault();
                onOpen(item.address, event.metaKey || event.ctrlKey);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                setMenuId(item.id);
              }}
              onDragEnd={() => setDraggedId(null)}
              onDragOver={(event) => event.preventDefault()}
              onDragStart={() => setDraggedId(item.id)}
              onDrop={() => {
                const dragged = bookmarks.find((candidate) => candidate.id === draggedId);

                if (dragged && dragged !== item) {
                  onMove(dragged, index);
                }

                setDraggedId(null);
              }}
              onPointerDown={(event) => {
                if (event.button === 0) {
                  event.preventDefault();
                }
              }}
            >
              <Globe size={12} />
              <span className={styles.bookmarkName}>{item.title || browserAddressHost(item.address)}</span>
            </button>
          )}
          onOpenChange={(open) => setMenuId(open ? item.id : null)}
        />
      )))}
    </div>
  );
}
