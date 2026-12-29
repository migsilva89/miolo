# A sidebar of spaces and bots in the space window

Status: done · 2026-12-21

## TLDR

The row of space icons in the space's title bar gives way to a sidebar on the right edge of the space
window: a thin column of space icons and bot faces that a button at its foot opens into a named tree,
like the space rail's "Show names". Unlike the row, it shows the bots without a space and every space's
bots, with the same signs for "asks you" and "working". Window only; the service does not change.

## Decisions

Made with the owner on 2026-12-21, from the mock in `.local/sidebar-mock/` (variant 6, outside the
repository):

- **Mock 6: a rail that opens into a tree.** Closed, a 60px column of icons and faces with their
  status dots; the button at its foot opens the tree with names, which takes its own width while the
  chat narrows. Chosen over a fixed tree (too wide), an icon
  rail alone (names only on hover), a list by status and an Arc-style per-space sidebar.
- **On the right by default.** The space's own rail of bots and views is on the left; putting this one
  on the right keeps two columns of icons from standing side by side.
- **One setting: which side,** Right or Left, in Settings → General next to Look, on this computer
  only. Whether it is open or closed needs no setting: the button remembers it, as the rail's does.
- **The space's own rail stays as it is.** Its bots appear in both places; nothing that works today
  changes.
- **Only inside the space window.** The home screen keeps its brain and cards.
- **No search row.** The sidebar already lists every space and bot, and ⌘K keeps working from the
  keyboard (it searches chats; finding spaces and bots by name is another spec).
- **A button opens it, not the pointer** (the owner, 2026-12-21, after trying hover in Miolo dev): the
  first build opened over the chat when the pointer rested on it, with a pin to keep it open. It opened
  when not wanted, so it now works like the space rail: a button at its foot, "Show names" / "Hide
  names", and no hover, pin, overlay or mask. Settings moved from a row at the foot, where it stood
  apart, to the row under New space, open and closed; the bots under a space are indented as a whole row, and
  a space with its bots shown sits in one soft outlined block with them, so in the closed column too it
  is clear which bots are whose.
- **⌘1…9 and the ⌃Tab switcher stay.** The sidebar shows each space's shortcut. Only the row and its
  "…" button go.
- **A Settings row at the bottom opens Miolo's settings,** the ones behind the home's gear, which
  are unreachable from inside a space today.

- **A sign is a door** (the owner, 2026-12-29: a dot on a space took two clicks, and then the wrong chat). A
  folded space with an amber or white dot opens the bot behind it, in the conversation that asks or has the
  unread answer; with no dot, or once its bots show below it, the space opens its Board as before. Amber is a
  question, white an unread answer, and work going on a small dim dot, no longer green. An arrow at the edge
  brings back a bot that needs the owner and is scrolled away. A bot of the open space keeps the open pane.

## Problem

Since 2026-12-19 a space's title bar carries a row of the other spaces' icons. It leaves out the bots
without a space (`BOT_NO_SPACE` is not switchable), so a bot such as a travel scout that waits for an
answer has no sign anywhere inside a space; it shows only icons, with names in tooltips; it shows one
amber dot per space, not which bot asks; and it competes with the title, the model picker and the tools
for the bar's width, so with many spaces most hide behind "…".

## Design

Everything lives in `apps/web`; no contract, service or module change. It names no module: it uses
each space's `label`, its module icon (`useModuleIcons`), its `bots` and their `asking`/`busy` flags,
all already in `InstanceSummary`.

**The sidebar (`space/space-nav.tsx`, `space-nav.module.css`).** A `<nav aria-label="Spaces and bots">`
built by `home-root` and handed to `SpaceWindow` as a node (`nav`, replacing `strip`), since
`home-root` owns the view and the switcher. Top to bottom:

- **Bots:** the bots of `BOT_NO_SPACE`, face and name, with "asks you" or "working" as muted text
  when open. Picking one opens its chat.
- **Spaces:** `spaceSwitchable(instances)`, in that order (the same order ⌘1…9 follow). A row is the
  module icon (`ModuleIcon`), the label, its shortcut (`spaceKeyName`) for the first nine, and a chevron.
  Picking the row shows that space's Board with the chat closed, even for the open space. The chevron shows or
  hides that space's bots below it, indented; picking one opens that bot's chat beside the space's Board.
  The open space always shows its bots, so its row has no chevron.
- **New space** (the home's existing add flow, `setSpaceRequest`) and **Settings** right under it; then,
  at the foot, the button that shows or hides the names.

Signs, the same as the ⌃Tab switcher's: an amber dot on a face that asks you, a green one on a face that
is working; a folded space shows the dot of its bots (amber first). The open space's row, or the open
bot's row, is pressed.

**Open and closed.** The column is in the layout, after `SpaceSplit` in the window's body, under the
title bar, like the left rail: 60px closed, with a tooltip on each row naming it, and 260px open, when
the chat narrows. The button at its foot (`PanelRightOpen` / `PanelRightClose`, mirrored on the left)
switches between the two, as the rail's toggle does. Nothing opens it on its own, so it never covers the
chat or the web pane's native view, and needs no mask and no Escape of its own.

**Kept on this computer** (`localStorage`, parsed with zod like `miolo.spaceRecent`):
`miolo.spaceNav.open` (boolean, like `miolo.spaceRail.open`), `miolo.spaceNav.unfolded` (the ids of
spaces whose bots are shown; the open space's are always shown), `miolo.spaceNav.side` (`right` | `left`, default `right`). The side
setting follows `useLook`: `settingsNavSide` in `settings.types.ts`, a small `useNavSide` hook that
sets `<html data-nav-side>`, the same line in `index.html`'s early script so the first paint is right,
and a `SegmentedControl` row in `settings-general.tsx`. The sidebar's CSS reads the attribute, so an
open space follows the setting at once without passing state down.

**Settings from inside a space.** `SettingsRoot` keeps its own open state today. It becomes controlled
by `home-root` (`isOpen`, `setIsOpen`), so the sidebar's Settings row and the home's gear open the same
dialog; it opens above the space window.

**What goes.** `space-strip.tsx` and its CSS, the `strip` prop of `SpaceBar` and `SpaceWindow` (the bar
gets its `grow` spacer back), and the switcher's `click` mode, which only the "…" button opened
(`SpaceSwitchMode` becomes `held` only; its key-hint line keeps the held text).

**Where it does not show:** the home's own web and media window (`BOT_NO_SPACE` with no bot), as the row
did not; `home-root` leaves `nav` empty there.

**macOS and Windows:** nothing differs; shortcuts read ⌘1 or Ctrl+1 through `spaceKeyName`.

## Out of scope

- The home screen.
- Finding spaces and bots by name in ⌘K.
- Changing the space's own rail on the left.
- Reordering spaces by dragging them in the sidebar.
- The phone page.

## Phases

### Phase 1 — The sidebar replaces the row

- [x] `space-nav.tsx` and its CSS: Bots, Spaces with chevrons and indented bots, New space,
      Settings; signs and the pressed row; Arc tokens only, in both looks (Graphite and Classic).
- [x] Open and close with the button at the foot; tooltips on the closed column.
- [x] `localStorage` for open and unfolded groups, parsed with zod.
- [x] `SpaceWindow` takes `nav` and lays it to the right of `SpaceSplit`; hidden on the home's web
      window.
- [x] `SettingsRoot` controlled by `home-root`; the Settings row opens it over the space.
- [x] Remove `space-strip.tsx`, its CSS, the `strip` props and the switcher's `click` mode.
- [x] `architecture.md` → The window: the space window gains the sidebar of spaces and bots.

Done when: in Miolo dev on a test data folder, inside a space, every space and every bot (with and
without a space) can be reached from the sidebar; a bot that asks shows amber both folded and unfolded;
opened, the sidebar narrows the chat and the web pane instead of covering them; open survives closing and reopening the
window; ⌘1…9 and ⌃Tab still work; `miolo-green` passes.

### Phase 2 — Which side

- [x] `miolo.spaceNav.side` and `useNavSide`; a "Sidebar" row with Right / Left in Settings →
      General, after Look.
- [x] On the left: the sidebar sits before the space's rail, opens to the right, and its border and
      icon flip.

Done when: switching the setting moves the sidebar at once in an open space and after a restart, and
both sides open and close; `miolo-green` passes. The owner tests both phases in Miolo
dev before any pull request.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — The sidebar replaces the row | Done | 2026-12-21 | Driven in a browser tab on a dev service with 7 spaces and 2 bots without a space. An asking or working dot was not seen: no model sign-in to make a bot ask. Reworked the same day from hover-and-pin to a button, after the owner tried it in Miolo dev. |
| Phase 2 — Which side | Done | 2026-12-21 | Left and Right switched from the sidebar's own Settings row with a space open, and kept after a reload. |
