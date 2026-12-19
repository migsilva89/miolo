# Switch spaces and bots without going home

Status: done · 2026-12-19

## TLDR

Inside a space you can only reach another space by closing it, going back to the home and opening the
next one. This adds a row of space icons to every space's title bar (one click, or ⌘1…9, changes space)
and a ⌃Tab switcher like macOS's ⌘Tab, with spaces on top and bots below. Both stay in the window
only; the service does not change.

## Decisions

Made with the owner on 2026-12-19, from the mock in `.local/switcher-mock/` (outside the repository):

- **Two parts, one spec, two phases:** the title-bar row first, the ⌃Tab switcher second. The "…" at
  the end of the row opens the switcher, so the row never has to fit every space.
- **The row keeps a fixed order:** the order the service lists the spaces in, so a space always sits in
  the same place and ⌘2 is always the same space (Paseo does the same in its sidebar). The ⌃Tab switcher
  puts the most recently used spaces first instead, as macOS does.
- **Number shortcuts:** ⌘1…9 on macOS, Ctrl+1…9 on Windows. Neither system reserves them (Windows uses
  Win+1…9 for the taskbar) and Miolo uses no number shortcut today (browser zoom is ⌘ with − = + 0).
- **The switcher's bot row shows every bot**, those waiting for you first, then those working, then the
  rest. Picking one opens its space with its chat.
- **The owner tests both phases in Miolo dev before any pull request is opened.**

## Problem

Today a space opens as a window over the home (`SpaceWindow`, driven by `view` in `home-root.tsx`).
Going from Mail to Jira means closing Mail, finding Jira on the home and opening it; a bot in another
space is the same. The ⌘K search finds words in chats, not spaces or bots by name. The dock
(Control+Option+Space) reaches bots from outside the window, but there is nothing inside it.

## Design

Everything lives in `apps/web`; no contract, service or module changes. It names no module: it uses
each space's `label`, its module icon (`useModuleIcons`) and its bots' `asking`/`busy` flags, all
already in `InstanceSummary`.

**Changing space.** `SpaceWindow` already gets `instances` and `onView`; `home-root` saves the current
space's last view (`spaceLastSave`) whenever `onView` moves to another space. A switch is therefore
`onView(spaceLastView(id))`, keeping the window's expanded state: the new space opens on the pane and bot it was last left on, and the old one
is remembered. Picking a bot is `openCard(instanceId, botId)` without an anchor, which already opens the
space with that bot's chat (bots without a space go to `BOT_NO_SPACE` the same way).

**Phase 1: the row (`space-strip.tsx`, `space-strip.module.css`).**

- Sits in `SpaceBar`, after the title and model picker, taking the free space up to the tools (it
  replaces the `grow` spacer). Hidden on the home's own web/media window (`isHomeWeb`). `home-root`
  builds it and hands it down as a node (`strip`, like `send`), since it owns the view and the switcher.
- Leaves out "Bots without a space" (`BOT_NO_SPACE`), which is not a space (`spaceSwitchable`).
- One 30px chip per enabled space, in the order of `instances`, with its module icon (or the first
  letter of the label when the module has no icon), a tooltip with the label and its shortcut, and an
  amber dot when one of its bots is asking. The open space's chip is pressed.
- Shows only as many chips as fit: a `ResizeObserver` on the row gives its width, and the row keeps the
  first `n` that fit. Phase 2 adds the "…" button for the rest.
- ⌘1…9 / Ctrl+1…9 opens the nth enabled space, from the home or from a space, through one `keydown`
  listener (capture phase, so the terminal and text fields don't swallow it) in `use-space-switch.ts`,
  the hook `home-root` uses for the row and the switcher. Platform from `document.documentElement.dataset.platform`, as in `notes.constants.ts`.
- The web pane is a native page that keeps the keys it receives. Its preload (`browser.constants.ts`)
  already forwards ⌘F to the host as `{ mioloFind: true }`; it forwards ⌘/Ctrl+1…9 the same way as
  `{ mioloKey: { type, key, metaKey, ctrlKey, shiftKey } }`, and `browser.utils.ts` (where
  `browserFindMessage` is handled) replays it on the page's `window` as a `KeyboardEvent`, so the same
  listeners serve both. A web page shown inside Miolo no longer receives ⌘/Ctrl+1…9 or Ctrl+Tab (a
  site like Slack's web app loses its own ⌘1…9); accepted with the owner on 2026-12-19.

**Phase 2: the switcher (`home-switch.tsx`, `home-switch.module.css`).**

- A `Dialog` from `@miolo/ui` opened by `home-root`, like `HomeSearch`, so it works over the home and
  over a space. Styled like the mock: a dark rounded panel over a dimmed window, spaces row on top,
  bots row below, a line of key hints at the bottom.
- Spaces most recently used first: the open space, then the ones left most recently. `spaceLastSave`
  (called whenever a space is left) also moves it to the front of a list in `localStorage`
  (`miolo.spaceRecent`, at most 50). Spaces never opened follow in the row's order. Each tile: module icon, label, its bots' faces
  (`BotFace`, small) and a dot: amber when a bot is asking, green when one is working.
- Bots: every bot of every space, asking first, then busy, then by name; face, name, space label.
- **Held mode (⌃Tab, Ctrl+Tab on Windows):** opens with the previous space selected (the first one when
  on the home). Tab and Shift+Tab walk the spaces and then on into the bots, Esc cancels. Arrows don't
  serve here: with ⌃ held, macOS takes ⌃←↑→↓ for Mission Control and desktops (found by the owner,
  2026-12-19). They still move in click mode. The mouse works too, as on macOS: pointing at a tile
  selects it once it moves (a pointer resting where the panel appears selects nothing), and ⌃+click (a
  right-click on macOS) opens it instead of the page's menu. Letting go of Control
  opens the selection, so a quick ⌃Tab goes back to the previous space, as on macOS.
- **Click mode (the "…" at the end of the row):** the same panel, but letting go of Control does
  nothing; Enter or a click opens, Esc closes.
- When there are more tiles than fit, a row wraps onto a second line inside a panel at most 90% of the
  window wide.
- The web pane's preload also forwards Ctrl+Tab (with Shift) and Control's keyup as `mioloKey`, so the
  switcher works while that pane has the keys.

**macOS and Windows.** Only the keys differ: ⌘ on macOS, Ctrl on Windows for the numbers; Control on
both for Tab. Labels say ⌘1 / ⌃Tab on macOS and Ctrl+1 / Ctrl+Tab on Windows.

**Orbs.** Orbs has no switcher between bots or groups to follow. Paseo's `keyboard-shortcuts.ts`
(⌘/Ctrl+digit jumps to the nth workspace in the sidebar's fixed order) is the model for the number
keys; no code is copied.

## Out of scope

- The ⌘K "go anywhere" palette (idea 2 of the mock).
- Choosing or pinning which spaces the row shows, or reordering them.
- The phone page and the dock.
- Changing the order of spaces on the home.

## Phases

### Phase 1 — Space row in the title bar and ⌘1…9

- [x] Step 1: `space-strip.tsx` and its CSS module: chips in `instances` order, pressed state, asking
      dot, tooltip with label and shortcut, fit to width with a `ResizeObserver`.
- [x] Step 2: Put it in `SpaceBar` as a `strip` node built by `home-root` and passed through
      `SpaceWindow`; skip it on `isHomeWeb`.
- [x] Step 3: ⌘/Ctrl+1…9 in `home-root` opens the nth enabled space, from the home or a space.
- [x] Step 4: Forward ⌘/Ctrl+1…9 from the web pane's preload and handle it beside `mioloFind`.

Done when: in Miolo dev on a copy of the test data folder, clicking a chip and pressing ⌘1…9 change
space from the home, from a space, from the terminal and from the web pane; each space comes back on the
pane it was left on; narrowing the window drops chips from the end; the asking dot follows a bot that
asks. Checked by driving the page in a Paseo tab, then by the owner in the real window.

### Phase 2 — ⌃Tab switcher

- [x] Step 1: Recent spaces in `space.utils.ts`, saved by `spaceLastSave` when a space is left.
- [x] Step 2: `home-switch.tsx` and its CSS module: spaces row, bots row, hints; held and click modes;
      Tab, Shift+Tab, arrows, Enter, Esc, Control's keyup.
- [x] Step 3: ⌃Tab / Ctrl+Tab in `home-root` opens it held; picking a space or a bot opens it.
- [x] Step 4: The "…" button at the end of the row, shown only when some chips don't fit, opens it in
      click mode.
- [x] Step 5: Forward Ctrl+Tab and Control's keyup from the web pane's preload.

Done when: a quick ⌃Tab goes back to the previous space; holding ⌃ and pressing Tab walks the spaces,
↓ moves to the bots, letting go opens the choice; the "…" opens it in click mode; it works from the home,
a space, the terminal and the web pane. The owner tries it in Miolo dev; then `miolo-green`, and the
pull request only when the owner asks. The Windows keys are checked on the Windows PC.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Space row in the title bar and ⌘1…9 | Done | 2026-12-19 | Driven in a Paseo tab on a 12-space test copy: chips, ⌘1…9 from home, a space and the terminal, last pane kept, narrow row drops chips. "Bots without a space" left out. Web-pane forwarding untested outside the real window. |
| Phase 2 — ⌃Tab switcher | Done | 2026-12-19 | Driven in a Paseo tab: quick ⌃Tab goes back, held ⌃Tab walks spaces, ↓ to bots, release opens, "…" opens it in click mode, Esc closes. Real ⌃ key, the web pane and Windows still to be tried in the real window. |
