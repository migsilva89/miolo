# A real browser: move the window to Electron

Status: in progress · 2026-12-30

## TLDR

Miolo's window moves from Electrobun to Electron, so the built-in browser behaves like a normal one: menus, chats
and pictures open in front of the page, "Continue with Google" windows work, and passwords can be saved. Only the
window changes. Spaces, bots, routines and data stay in the Bun service. People who already have Miolo get it as a
normal update.

## Decisions

Made with the owner on 2026-12-30:

- **Engine:** Electron replaces Electrobun. A prototype that ran Miolo's real page proved it (see Problem).
- **Saved passwords and bots:** a bot asks to sign in and the owner presses Fill. The bot never sees the password.
- **The bot's small browser** stays where it is, over the corner of the chat. Closing it keeps it closed; that fix
  ships before this plan.
- **Release:** Mac and Windows at the same time, for everyone.

Changed while building, 2026-12-30:

- **No new bot tool.** A bot already hands a page over with `browser_takeover`. Its card in the chat now has
  "Sign in…" when a password is saved for that site: it fills it in, sends it and lets the bot go on. A second
  tool for the same moment would have made bots choose between the two.
- **The old engine's folder is removed on both systems**, about 20 seconds after the new Miolo opens. It held logins
  that this browser cannot read.
- **The moved outside-agent command on Windows** is told in the changelog, not in Settings.
- **One list of saved passwords, each space's own account first.** Sign-ins stay separate per space. The list is shared,
  so a password is typed once, and a space is offered first the account it used last.
- **Each update downloads whole on Windows.** Fetching only what changed never works with a file name that stays the
  same between releases: it failed and then downloaded everything after all.
- **Which account to fill in is picked in a system menu**, not in the page. A review of the code showed that a space's
  own code, which runs in Miolo's page, could wait for any click and answer for the owner. It cannot press that menu.
- **A page opens a window only after a click in it.** What a bot opens is a tab, the only thing its tools see.
- **Chat fixes ship together with this**, asked for by the owner: a bot that asks inside a conversation with another bot
  is answered there, and a picture stays where the bot sent it.

## Problem

- **No passwords.** Electrobun's Chromium has no way to save or fill them.
- **Sign-in windows break.** Every pop-up is refused and reopened as a tab, so the page that asked never gets its
  answer.
- **The page covers Miolo.** It is a native view drawn above the page's HTML. Miolo cuts holes in it for menus, and
  anything not on that list is covered: a picture opened from the chat was cut in half until 2026-12-30.

The prototype (Electron 45, made-up data, macOS) showed all of these working, and a bot reading, typing, clicking
and taking pictures in a tab out of sight. It also found four traps, which the design below answers:

1. Google refuses the sign-in when the browser hides that it is Electron, and takes it when it says so.
2. Filling a password when the page loads lets a bot read it.
3. Moving a page inside the document reloads it.
4. A hidden page stops drawing, so a bot's clicks and pictures fail there.

Not proven yet: a real Google account, passkeys, anything on Windows, and the update from an installed copy.

## Design

### Where it lives

Core only: `apps/window` (rewritten), the browser parts of `apps/web`, the messages in `packages/contracts`, and a
sentence in the bots' browser notes in `packages/agents`. No module changes.

### The window

- Electron's main process runs on Node. It finds or starts the service as today, using a **Bun program shipped
  inside the app**, because the service, its workers and module installs need Bun.
- On macOS, Bun and the service keep their present paths inside `Miolo.app`. The start-at-login entry and other
  agents' connections to Miolo (`rpc.outside.ts`) store those paths. On Windows the paths change, so the new app
  rewrites its login entry at first start; an outside connection must be copied again from Settings.
- The page talks to the window through one bridge, `window.mioloWindow`, given by a preload script with context
  isolation on. It replaces `__electrobunSendToHost`. The main process answers only the service's own address.
- Everything the window does today has an Electron feature: menu, tray, notices with a click (Windows too), dock and
  quick note windows, global shortcut, folder dialog, single instance, saved frame, taskbar identity. This removes
  the native bridge, the mouse and taskbar patches, the GPU switch and the leftover-clone cleaner.
- The service takes a new port at every start, and the page's own settings (look, sidebar names, drafts, open tabs)
  are kept per address. The service will ask for its last port first, and take another only when that one is busy.

### The browser

- Each tab is an Electron `<webview>` in **one fixed layer**: above the space window, below every dialog and menu.
  It is never moved in the document. The cut-out code (`browser-mask.utils.ts`) goes away.
- A tab a bot uses out of sight stays drawn behind the page while it is in use.
- Bots' clicks, typing and pictures go through Electron's debugger on both systems. Windows had only script input.
- A real pop-up window opens for a sign-in, keeps its link to the page that asked, and shows its address. A plain
  "open in a new tab" link still makes a tab.
- The browser says it is Electron.
- Each space keeps its own logins, as today. Camera, microphone, location and notices ask the owner, per site.
- **Logins do not carry over.** Cookies kept by the old engine are not read; the owner signs in once more per site.
  Bookmarks stay, because the service keeps them.

### Saved passwords

- After a sign-in, Miolo asks "Save the password?" with Save, Not now, and Never for this site.
- They are encrypted with Electron's `safeStorage` (Keychain on macOS, DPAPI on Windows), in a file only the window
  reads. They never reach the service, a bot, a backup or the phone.
- A password is offered only on the exact site it was saved on, over https or on this computer, in the main page and
  not in a frame inside it. It is filled **only after a press on Fill in Miolo's own window**.
- **For bots:** the card of `browser_takeover` offers "Sign in…" when a password is saved for that site. If a bot
  touches the tab before the form is sent, what Miolo filled in is taken out first, and a password the page shows is
  hidden again. A page read says only that the field is filled in.
- Settings → Browser lists saved sites and user names, with Remove. It never shows a password.

### Updates

- **From an installed copy.** Today's updater accepts any app whose `version.json` has the expected name, version and
  hash (read in Electrobun 2.0.8's source), so the Electron app can travel as its update:
  - macOS: the archive holds the new `Miolo.app` with that file inside; the usual Restart swaps it.
  - Windows: the archive holds a small starter and the new installer. It installs for the current user without
    questions, opens Miolo, and removes the old folder and its uninstall entry.
- **After that**, `electron-updater` with the same quiet download and Restart button.
- Every release keeps carrying the old-format files, so a copy that skipped versions can still cross.
- If the new app does not start, the owner reinstalls from the website. Data is in the service's folder and is not
  touched by the swap.

### What is taken from where

- Orbs (MIT) also uses Electrobun, so there is no Electron window to follow there.
- Paseo (Apache 2.0) uses Electron with `<webview>`. Its pop-up rules may be adapted, with a notice in
  `THIRD_PARTY_NOTICES.md`.
- New packages: `electron`, `electron-builder`, `electron-updater` (all MIT).

### macOS and Windows

| | macOS | Windows |
|---|---|---|
| App | Signed and notarised as today, same identifier | Unsigned as today |
| Download | `Miolo.dmg` | One installer, for the current user |
| Password key | Keychain | DPAPI |

## Out of scope

- Chrome extensions, including 1Password's.
- Importing passwords, logins or bookmarks from Chrome.
- Syncing passwords between computers, and using them from the phone.
- Linux.

## Phases

### Phase 1 — Prove the crossing

The riskiest part first; if it fails, the update design changes before anything is built on it.

- [x] Step 1: Pack a bare Electron app as an Electrobun update, and serve it from a local feed.
- [x] Step 2: On macOS, a small test app on Electrobun 2.0.8, with its own name and folder, crosses to a signed Electron app.
- [x] Step 3: The same on Windows, with the starter and installer (one of GitHub's machines).
- [ ] Step 4: Try a passkey, and the owner tries a real Google account, in the prototype.

Done when: both systems cross without a reinstall, and the result of each test is written here.

Result on macOS (2026-12-30): it crosses. The old app downloaded the update, swapped itself and reopened as the Electron
one, with its signature intact. Electrobun 2.0.8 refuses the new app unless it also carries:

- `Contents/Resources/version.json` with the same identifier, channel, version and hash as the feed;
- `Contents/MacOS/launcher`, a real file. A few lines that start the Electron program beside it are enough;
- `Contents/Resources/uninstall`, Electrobun's own helper, copied from the old app.

Result on Windows (2026-12-30): it crosses. The old app opened the starter, the installer ran without questions, the new
app opened by itself, and the Desktop and Start Menu shortcuts point to it. The next version then came through
`electron-updater` while a Bun program was running from the install folder.

Result with the real Miolo (2026-12-30, GitHub's machines): the published 0.1.71 became this window after Restart, in 78
seconds on macOS and 96 on Windows, and this window then became a newer version by its own updater. The space, the start
at login and, on macOS, the signature held, and the old engine's folder went. On macOS the second update asked for the
Keychain password, because that build had a made-up certificate. Two builds of a small app signed with the real one read
each other's passwords without a question, so **every release has to be signed by the same team**.

### Phase 2 — The window

- [x] Step 1: Electron main process, bridge and shipped Bun; the page opens from the service on both systems.
- [x] Step 2: Port today's window features one by one, from the list in Design.
- [x] Step 3: The service asks for its last port.
- [x] Step 4: Delete Electrobun, its patches and its build scripts.

Done when: every feature in the list works by hand on both systems, and `bun run service:check` passes.

### Phase 3 — The browser

- [x] Step 1: Tabs as `<webview>` in the fixed layer; remove the cut-outs.
- [x] Step 2: Pop-ups, permissions, downloads, right-click, find and zoom.
- [x] Step 3: Bots' actions through the debugger, in tabs in and out of sight.

Done when: each menu and dialog opens in front of a page, a sign-in window answers its page, and a bot signs in to a
test page in a hidden tab, on both systems.

### Phase 4 — Saved passwords

- [x] Step 1: Save, offer, Fill, Never for this site, and the list in Settings.
- [x] Step 2: "Sign in…" on the takeover card (see Decisions).
- [x] Step 3: Look for a way a bot or a page can get a password without a press on Fill.

Done when: a saved password fills after a restart, and a bot signs in with it without the password appearing in its
chat, its tools or the logs.

### Phase 5 — Release

- [ ] Step 1: Release scripts and the Windows workflow build, sign and publish the new files beside the old-format ones.
- [x] Step 2: Update `architecture.md` (Runtime), `RELEASING.md`, `quality-gate.md`, the setup skill and the README.
- [ ] Step 3: The owner uses a release build for a day on a copy of the data; the crossing is repeated on both systems.
- [ ] Step 4: Publish for everyone.

Done when: an installed 0.1.x on each system updates itself and opens with its spaces, bots and settings.

## Known limits

- The code of a module from outside Miolo runs in Miolo's own page (off by default, and it runs with the owner's access).
  It cannot fill a password in, but it could read a page after the owner does, as an extension of a browser could.
- Passkeys are untested. Protected video (Netflix and others) does not play: it needs Google's Widevine.
- A site that asks for a password in the browser's own box (HTTP sign-in) shows its refusal instead.
- A password typed in a separate sign-in window is not offered for saving.
- A page's own alert box stops a bot on that page until the owner closes it.
- On Windows, a taskbar button pinned to the old Miolo stops working after the crossing and has to be pinned again.
- When the service crashes, the page says it cannot be reached until Miolo is opened again, as before.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Prove the crossing | In progress | 2026-12-30 | Both systems cross, also with the real 0.1.71; a passkey and a real Google account wait for the owner |
| Phase 2 — The window | Done | 2026-12-30 | The quick note's shortcut, the tray and a notice's click wait for a person |
| Phase 3 — The browser | Done | 2026-12-30 | Tried by hand on macOS only |
| Phase 4 — Saved passwords | Done | 2026-12-30 | Tried by hand on macOS only |
| Phase 5 — Release | In progress | 2026-12-30 | Builds on both systems; the owner's day of use and publishing to do |
