# Quit from the tray, one window on Windows, and the phone fixes from a tester's report

Status: done · 2026-12-10

## TLDR

Miolo gets a tray icon (Windows notification area, macOS menu bar) with Open Miolo and Quit Miolo. Quit now stops the
service too, and on Windows a second launch shows the running window instead of starting another copy. The same
spec fixes five things a tester hit on 0.1.51, mostly from the phone: a chat that stays stuck after a dropped
connection, a squeezed thread card, videos that won't play in the chat, small text on question cards, and the
three-bot limit ignoring the owner's answers.

## Decisions

Made with the owner on 2026-12-10:

- **One spec, seven phases.** Each phase works without the others and can ship on its own.
- **Tray on both systems.** Windows notification area and the macOS menu bar, with the same menu.
- **Quit stops everything.** Every Quit (tray, dock menu, ⌘Q) stops the window and the service. Bots and routines
  stop, and the phone can't connect until Miolo is opened again. That's what "Quit" means to a person. Today the
  service keeps running unseen, and on Windows only Task Manager stops it.
- **Any answer from the owner resets the bot chain.** Answering a question card, or writing in a bot-to-bot
  conversation, counts as the owner's own instruction, so that bot may hand the work on to up to three more.
- **Bigger text on question cards is a setting.** A switch in Settings, General, on by default (a default chosen
  while writing this spec; the owner may change it in review).
- **After review (2026-12-10):** a repeated send is dropped before it does anything when its request already reached
  the bot, as an input or as a question's answer (the answer entry carries the request id); the phone marks the line
  unreachable while no socket is open; the routine quiet check and the memory recap skip the answer entry.
- **While building (2026-12-10):** the larger-text switch is kept per device (like Look), since a phone wants it and a
  computer may not. A send cut short by a dropped connection is sent again with the same request id once the line is
  back, which pi-durable deduplicates, instead of comparing snapshots. The owner-answer entry counts only for the
  three-bot limit; routine proposals and permission prompts still read the latest input as before.

## Problem

A tester runs Miolo 0.1.51 on a Windows PC and uses it from an Android phone over Tailscale. Their report, checked
against the code:

1. **No way to quit on Windows.** There's no app menu and no tray icon. With the dock on screen, the close button
   only hides the window (`apps/window/src/main.ts:235`), and the only way out is the dock brain's right-click menu.
   Even then the service keeps running, because it's started detached (`apps/window/src/window-service.ts:31`).
2. **Copies of the window pile up.** Nothing stops a second window on Windows. `window-service.ts` reuses a running
   service, but the window has no lock, and Electrobun's `reopen` event fires only on macOS. Closing the window
   (hidden) and opening Miolo again from the Start menu starts another launcher. The tester found three, with
   31 WebView2 processes using 8.6 GB.
3. **The chat stays stuck after "WebSocket closed (code 4000: no answer)".** One ping that gets no answer within 4 s
   drops the socket (`apps/web/src/services/rpc/rpc.utils.ts:69`, `rpc.constants.ts:5`). A busy PC (a video render)
   does that every 10 s. The socket reconnects, but the failed action's text stays (`use-bot-chat.ts:16`, cleared
   only by a new chat update, `:35`), and so does the stop spinner (`chat.busy`, `chat-root.tsx:132`). A `send` the
   service did get is reported "Not sent" and put back in the field, so it can be sent twice.
4. **The collapsed bot-to-bot thread card squeezes its title on the phone.** The head row never wraps. The title
   (`.tag`, `chat-talk.module.css:5`) has no `min-width` or `nowrap` and ends up one word per line, while the summary
   is the only part that truncates ("Serafim a…").
5. **A video sent in the chat won't play.** `PanelAttachment` (`panel-attachment.tsx`) downloads the whole file as
   base64. It shows images in a lightbox and text inline; everything else is a "Save to Downloads" button that saves
   on the computer (`rpc.media.save`), so on the phone the tap seems to do nothing. A space plays the same file
   through `<video>` on the `/files` route, which serves ranges (`apps/service/src/service-files.ts`).
6. **Question cards are the same size as answers.** The question, choices and "Other" use `--text-sm` (14 px)
   (`panel-chat.module.css:2,6,13`), the same as messages.
7. **The owner's answer doesn't reset the three-bot limit.** `collaborationQueryOrigin`
   (`packages/agents/src/services/collaboration/collaboration-query.origin.ts`) looks only at the conversation's
   latest input. An answer to a question card is a tool result, not an input, so the chain keeps counting and the
   next handoff is refused with "cannot be forwarded again".

## Design

### Tray and Quit (window, both systems)

- `apps/window/src/window-tray.ts` creates an Electrobun `Tray` once the main window exists. It has a monochrome
  template image for the macOS menu bar and a coloured `.ico`/`.png` for Windows, both drawn from the existing
  icon artwork in `apps/window/assets`, and the menu is **Open Miolo** · separator · **Quit Miolo**. On Windows a
  left click opens Miolo and a right click shows the menu; on macOS a click shows the menu, as menu-bar items do.
- **The close button never quits.** With the tray always there, closing the main window always hides it. This
  drops the dock/no-dock branches in `main.ts`'s `will-close`, but keeps the guard for the closing space browser.
  On macOS the Dock icon (`reopen`) brings the window back as today; on Windows the tray icon or a new launch does
  (Phase 2).
- **Quit stops the service first.** A `windowQuit()` in `window-service.ts` finds the service by its lock, sends it
  `SIGTERM` and waits for it to go, then calls `Utils.quit()`. The update path already does this
  (`window-update.ts:113-116` with `windowUpdateServiceGone`); both use one helper. The tray, the dock's
  "Quit Miolo" (`main.ts:326`) and the macOS menu's ⌘Q (a `before-quit` handler that runs the same stop once) all go
  through it. The update restart keeps its own order (stop the service, then hand off to the updater).
- `window-taskbar.ts:10`'s comment ("the service keeps running after the window closes") is updated.

### One window on Windows

- At the top of `main.ts`, before any window is made, `windowSingle()` in a new `window-single.ts` takes a per-user
  named mutex through `bun:ffi` (`CreateMutexW` in `kernel32`, one name per data folder) and tries to take it
  without waiting (`WaitForSingleObject(…, 0)`), so two launches at once cannot both win. If another window holds it,
  this launch writes a small request file `window-show` in the data folder and quits at once.
- The running window watches that file (`fs.watch` on the data folder) and calls `windowMainShow('opened again')`.
- macOS needs nothing: LaunchServices already sends `reopen`. The function returns at once on macOS. Electrobun 2.0.8
  has no single-instance API (the devkit has no `singleInstance` or mutex), so this is the smallest addition.

### Chat after a dropped connection (page)

- `rpc.constants.ts` / `rpc.utils.ts`: wait 10 s for a ping, and drop only after two missed pings in a row. Any
  message arriving on the socket counts as a ping answered. No ping goes out while a reconnect is still under way.
- `use-bot-chat.ts`: listen to `rpcLineWatch`. When the line comes back to `connected`, clear `failure` and wait for
  the fresh snapshot, which brings `busy` back up to date. A call rejected with the oRPC close error shows no red
  text; the composer reads "Reconnecting…" from the line state instead.
- `send` carries a client request id, passed to the conversation's submit as `miolo.send:<id>`; pi-durable
  deduplicates submissions by request id. When the send is rejected only by a dropped socket, the chat waits for the
  line to come back and sends the same request again, so the bot gets it once.

### Thread card on the phone (page)

- `chat-talk.module.css`: `.tag` gets `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis`
  and `.when` may shrink. Below 600 px, the head row of a collapsed card wraps: the summary takes its own line and the
  divider lines are hidden.

### Video and audio in the chat (page + service)

- The service serves a chat attachment at `/attachments/:attachmentId?instanceId=…&botId=…&conversationId=…`, with
  ranges, under the same auth as `/files`. The range logic in `service-files.ts` moves into a helper that both routes
  use.
- `PanelAttachment`: for `video/*` and `audio/*` it renders `<video controls>` / `<audio controls>` on that URL and
  doesn't load base64. Elsewhere it keeps the base64 load for images and text.
- Other files: in the Miolo window the button still saves to the computer's Downloads. In a phone browser it becomes
  an `<a download>` on the same URL, so the file lands on the phone.

### Bigger text on question cards (page)

- A "Larger text on questions" switch in Settings, General, kept per device in local storage (`miolo.large-questions`,
  on unless `off`) and set on `<html>` before the first paint, like Look. When on, the question, its choices and
  "Other" use `--text-base` instead of `--text-sm` (`panel-chat.module.css`).

### The owner's answer resets the bot chain (agents)

- When the owner answers a question (`question-action.answer.ts`), the answer also writes an entry of a new kind
  `miolo.owner-answer` into that conversation.
- `collaborationQueryOrigin` asks `collaborationQueryInput` to count it as an input and returns `0` for it, like
  `pi.user`. The other readers of the latest input (routine proposals, permission prompts) don't see it.
  The owner writing in a bot-to-bot conversation is already `pi.user` and already resets.
- The chat doesn't show the new entry. The question card already shows the answer.

### Architecture checks

Nothing here names a module. The service stopping on Quit is the owner's choice: routines don't run while Miolo is
quit, and that's what Quit means. Both systems are covered: the tray is Electrobun's, and the single window is
Windows-only because macOS already does it. No new dependency, and nothing copied.

## Out of scope

- A tray icon that shows bot state (badges, working dots).
- A "close the window but keep bots running" option. The tray's Open Miolo plus the close button already cover it.
- Stopping WebView2's GPU process from growing. Phase 2 should remove the extra copies; if one copy still grows,
  that needs its own root-cause.
- Lost tabs in the web pane, which the tester mentioned in passing.

## Phases

### Phase 1 — Tray and Quit

- [x] Tray images (menu-bar template and Windows icon) from the existing artwork.
- [x] `window-tray.ts` with Open Miolo and Quit Miolo; started from `main.ts`.
- [x] `windowQuit()` that stops the service and quits; used by the tray, the dock menu and `before-quit`; the update
      path shares its stop helper.
- [x] The close button always hides; `will-close` drops its dock branches and keeps the browser guard.

Done when: in a dev build on macOS, the menu-bar icon opens a hidden window, and Quit leaves no `bun` service
process (`pgrep -f apps/service`). The Windows checklist in the PR says the same for the notification area and Task
Manager.

### Phase 2 — One window on Windows

- [x] `window-single.ts`: named mutex; a second launch writes `window-show` and quits.
- [x] The running window watches `window-show` and shows itself.

Done when: on Windows, launching Miolo twice from the Start menu (once with the window hidden) leaves one
`launcher.exe` and the window on screen. macOS is unchanged.

### Phase 3 — Chat after a dropped connection

- [x] Longer ping wait, two misses before a drop, incoming messages count, no ping during a reconnect.
- [x] `useBotChat` clears the failure and refreshes when the line comes back; no red text for a close error.
- [x] `send` with a request id; "Not sent" only when the message is missing from the next snapshot.

Done when: in dev on a test data folder, pausing the service for 15 s (`kill -STOP`, then `-CONT`) during a reply
shows "Reconnecting…" and then a chat that works, with no red text, no stuck spinner and no doubled message.

### Phase 4 — Thread card on the phone

- [x] `chat-talk.module.css` changes for `.tag`, `.when` and the narrow layout.

Done when: in a Paseo tab at 390 px wide, a collapsed thread with a long title and long bot names shows the title on
one line (truncated) and the summary readable.

### Phase 5 — Video and audio in the chat

- [x] Range helper shared by `/files` and the new attachment route.
- [x] `PanelAttachment` plays video and audio from the URL; on the phone, other files download to the phone.

Done when: an MP4 attachment plays and seeks in the window and in a 390 px phone-sized tab, and a PDF downloads in
the tab.

### Phase 6 — Bigger text on question cards

- [x] `largeQuestions` setting with its switch in Settings, General.
- [x] `data-large` styles on the question card.

Done when: a question card's text and choices are visibly larger than messages with the switch on, and the same size
with it off.

### Phase 7 — The owner's answer resets the bot chain

- [x] `miolo.owner-answer` entry written on answer; read as an owner input by the collaboration queries.

Done when: in dev on a test folder, bot A asks bot B, B asks C, C asks the owner a question and gets an answer, and C
can then hand off to D without "cannot be forwarded again".

### Phase 8 — A second tester's report

Added with the owner on 2026-12-10, from a second tester's install notes.

- [x] Dependencies: `bun audit fix`, plus root `overrides` for `cross-spawn` 7.1.1 (the critical Windows command
      injection, pinned at 7.0.6 by pi-mcp and pi-coding-agent) and `lodash-es` 4.18.1. What is left needs a major
      upgrade upstream (excalidraw's `nanoid`, eslint's `minimatch`) or has no fix (`basic-ftp`).
- [x] Welcome: the Jev step says which level the first bot starts on (Ask when skipped, Auto when Jev is on).
- [x] Notices: a bot's notice carries its space and bot; on macOS a click shows Miolo with that chat open. Windows
      reports no click in Electrobun 2.0.8.
- [x] Chat: when one reply creates and then updates the same artifact, only the latest version's card shows.

Done when: `bun audit` shows no critical; the welcome note reads right both ways; the card helper keeps only the last
card per artifact (checked with a script on made-up tool calls).

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Tray and Quit | Done | 2026-12-10 | macOS dev: a quit request stopped the service, then the window. The tray icon was not seen (no screen access here); check it by hand, and on Windows. |
| Phase 2 — One window on Windows | Done | 2026-12-10 | Type-checked only; needs the Windows hand test. |
| Phase 3 — Chat after a dropped connection | Done | 2026-12-10 | Service frozen 30 s: the message sent meanwhile arrived once, no red text, no stuck Sending. |
| Phase 4 — Thread card on the phone | Done | 2026-12-10 | 390 px: title 254×17 px on one line (was 44×118). |
| Phase 5 — Video and audio in the chat | Done | 2026-12-10 | MP4 plays and seeks at 390 px; route answers 401/206/200/404 as it should. PDF download on a real phone not tried. |
| Phase 6 — Bigger text on question cards | Done | 2026-12-10 | 16 px on, 14 px off; the switch saves per device. |
| Phase 8 — A second tester's report | Done | 2026-12-10 | Audit: 16 left, none critical. Notice click untested by hand (needs a macOS notice). |
| Phase 7 — The owner's answer resets the bot chain | Done | 2026-12-10 | Type-checked; the A→B→C→D run needs a working model (the test folder's sign-in has expired). |
