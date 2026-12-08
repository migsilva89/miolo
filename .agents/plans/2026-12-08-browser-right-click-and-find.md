# Browser right-click menu and find in page

Status: done · 2026-12-08

## TLDR

Right-clicking in Miolo's browser opens a real system menu, as in Chrome: open a link in a new tab, copy
it, save or copy an image, cut/copy/paste, back, forward and reload, plus "Ask a bot" to hand what was
clicked to a bot. ⌘F (Ctrl+F on Windows) opens a small find bar. Both use what Electrobun already has
(`ContextMenu.showContextMenu`, the webview tag's `findInPage`); nothing is added to Electrobun.

## Decisions

Made with the owner on 2026-12-08:

- **Chrome-style CEF runtime:** not available. Electrobun 2.0.8 exposes no switch for it, and turning it
  on would mean keeping our own copy of Electrobun's native code. Miolo builds the pieces instead.
- **One spec, two phases:** the menu first, find in page second; each works without the other.
- **Extras in the menu:** only "Ask a bot". No "Search for…", no "Inspect".
- **Windows:** the same Miolo menu replaces WebView2's own, so both systems behave alike.
- **Find bar:** no "3 of 12" count; Electrobun's find does not report matches, and counting separately in
  the page could disagree with what is highlighted.

## Problem

Today a right-click on a page in a space's browser does nothing on macOS (CEF shows no menu) and shows
WebView2's menu on Windows, whose items do not know Miolo's tabs. To open a link in a new tab you must
copy the address by hand; to save an image you cannot. ⌘F does nothing, so a long page cannot be searched.
Orbs (`references/orbs/apps/desktop/src/desktop.ts`) only blocks the menu, so there is nothing to copy.

## Design

All of it lives in the core, in the browser (`apps/web/src/components/browser/`) and the window
(`apps/window/src/`). It names no module.

**Right-click, the path of one click:**

1. A page script, injected the way `browser-zoom.utils.ts` injects its key listener, catches `contextmenu`
   in the page, calls `preventDefault()` (this also hides WebView2's own menu) and sends a host message
   `{ mioloMenu: { link, image, selection, isEditable } }`, each field read from the clicked element.
2. The browser (`browser.utils.ts`, the tag's `host-message` handler) validates it with zod, builds the
   item list for that click, and asks the window: `__electrobunSendToHost({ browserMenu: { id, items } })`.
3. The window (`main.ts`, next to `folderAsk`) calls `ContextMenu.showContextMenu(items)`; on
   `context-menu-clicked` it sends the chosen action back with a `CustomEvent`, as `folderAsk` does with
   `BACKUP_FOLDER_EVENT`.
4. The browser runs the action.

**Items, shown only when they apply:**

| Clicked on | Items |
|---|---|
| a link | Open link in new tab · Copy link address |
| an image | Open image in new tab · Save image · Copy image · Copy image address |
| selected text | Copy |
| a text field | Cut · Copy · Paste · Select all |
| anything | Back · Forward · Reload |
| link, image or selection | Ask a bot › one line per bot in this space |

- New tab: `browserNewTab(instanceId, address)`. Back, forward, reload: the tag's `goBack`, `goForward`,
  `reload`.
- Copy text and addresses: the window's `Utils.clipboardWriteText` (CEF never settles
  `navigator.clipboard` in a page).
- Cut, paste, select all in a field: the same path on both systems (changed while building, 2026-12-08,
  instead of system roles on macOS only): cut copies the field's selection through the window, then the
  page deletes it; paste reads `Utils.clipboardReadText` and the page inserts it (`execCommand('insertText')`);
  select all runs in the page.
- Save image: the window fetches the address with Bun into the Downloads folder (a free name, never
  overwriting), and the pane shows it with the existing download badge (`browser-download.utils.ts`).
- Copy image: the window fetches it and calls `Utils.clipboardWriteImage`, which takes PNG; other formats
  are decoded in Miolo's own page from the fetched data (never tainted) and turned into PNG there. If that
  cannot be made reliable, the item is left out and the owner is told.
- Ask a bot: opens that bot's chat with the link, image address or selected text, and the page title and
  address, already written in the message box, not sent; the owner reads it and sends. The list is the
  bots the window around the browser shows in its rail.

**Find in page (⌘F / Ctrl+F):**

- The same page script also catches ⌘F / Ctrl+F (as the zoom keys are caught) and sends
  `{ mioloFind: true }`; ⌘F with focus on the pane's toolbar does the same.
- A find bar (`browser-find.tsx` + `browser-find.module.css`, Arc tokens) at the top right of the pane:
  a field, previous, next and close. Typing calls `tag.findInPage(text, { forward: true })`; Enter is next,
  ⇧Enter previous, Esc closes and calls `stopFindInPage()`. Switching tab or closing the pane closes it.
- The bar carries `data-browser-mask`, so the native page is cut around it as for the zoom toast
  (`BROWSER_MASK_TARGETS`).

**Data:** nothing stored. Messages between page, browser and window are zod-validated at each boundary.

**macOS and Windows:** the same code; the native menu is drawn by each system. Only the field roles
differ, as above. The bots' own browser driving (`browser-script.utils.ts`, CDP) is untouched: the page
script only reacts to a real right-click or key.

## Out of scope

- Saving and filling passwords (its own spec, for security).
- History, print, "Search for…", "Inspect", spell-check suggestions in the menu.
- A match count in the find bar.
- Any change to Electrobun.

## Phases

### Phase 1 — Right-click menu

- [x] Step 1: page script for `contextmenu` (link, image, selection, editable), with its zod message type.
- [x] Step 2: the `browserMenu` round trip in `main.ts` with `ContextMenu.showContextMenu`, answered by a
  `CustomEvent`.
- [x] Step 3: link, page and selection items (new tab, copy link, copy, back, forward, reload).
- [x] Step 4: field items (cut, copy, paste, select all), the same page path on both systems.
- [x] Step 5: image items (open, save to Downloads with the badge, copy address, copy image).
- [x] Step 6: Ask a bot: the bot list and opening its chat with the draft written.

Done when: in the dev window on macOS each item does what it says on a real page (a link, an image, a
field, selected text), the Ask a bot draft appears unsent, a bot driving the browser still works, and the
Windows CI is green; the owner tries the menu on Windows.

### Phase 2 — Find in page

- [x] Step 1: ⌘F / Ctrl+F caught in the page and on the toolbar.
- [x] Step 2: the find bar with field, previous, next, close, masked over the native page.
- [x] Step 3: Enter / ⇧Enter / Esc, and closing on tab switch or pane close.

Done when: in the dev window ⌘F opens the bar on a long page, typing highlights and jumps, Esc clears the
highlight, and nothing is left on screen after switching tab.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Right-click menu | Done | 2026-12-08 | Owner tried link, image save, paste and Ask a bot in the macOS dev window: all work. Windows not tried yet. |
| Phase 2 — Find in page | Done | 2026-12-08 | Owner tried ⌘F, Enter/⇧Enter, Esc and tab switch in the macOS dev window: all work. The small floating browser gets the menu but no find bar. |
