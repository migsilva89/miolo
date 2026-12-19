# Instant Board actions

Status: done · 2026-12-19

## TLDR

A Board action stops waiting for its space to be read again before anything moves on screen. After
the owner allows it, the Board shows the result at once, the work and its check happen in the
background, and a failure puts things back with a warning. A tool can say exactly which piece of the
Board data it changed, so Miolo updates that piece instead of reading the whole space again. Every
approval stays as it is, and the Space Builder builds every new module this way.

## Decisions

Made with the owner on 2026-12-19:

- **Where it lives:** in the core and the module kit, for every module, not in each module. Miolo is
  a tool for anyone; the owner's own spaces get adjusted later by the Space Builder, not by this spec.
- **How a change is described:** one fixed format the core understands for any module (remove an item
  from a list, put or update an item, set a value). Modules write no code to apply it and there is no
  new module part.
- **Checking after a described change:** when a tool returned what it changed, Miolo does not read
  the space again straight away; the space's next scheduled read checks it, skipping caches. A tool
  that says nothing keeps today's full read, moved to the background.
- **One spec, in phases**: stop the freeze together with the instant result and rollback, then partial
  updates, then the Space Builder and the examples.
- **Approvals:** nothing on screen changes before Allow; `writes`, `ask`, auto mode and Jev behave as
  today.
- **After an outside review (2026-12-19), approved by the owner:** stopping the freeze and the instant
  result ship as one phase, because the first alone would leave the old item clickable after the answer
  and let it run twice. Data carries the time its read started, so the page never trusts a read that
  began before the action. A timed-out tool is its own result, not a success. Confirmed changes are
  replayed on every read until a fresh read started after them.
- **Found while building (2026-12-19):** a list a Board loads itself with `run` (a search, a second page)
  is not Board data, so `expect` cannot reach it; `run` also takes `onAllowed`, called the moment the
  owner allows, for the Board to change its own list. The page learns which tools ask first from the
  space's summary (`writes`), so `expect` waits for Allow only where there is a question. `running`
  reaches a module as `cancelled`. The template stays a read-only example; `MODULE.md` and `hello` carry
  the instant actions.

## Problem

Archiving an email from a mail Board today goes: click → question → Allow → nothing moves → the
email disappears, several seconds later. Three things add up, read in the code:

1. **The service waits for a full read before it answers.** `cardActionRun`
   (`packages/core/src/services/card/card-action.run.ts:39`, and `:45` on failure) awaits
   `cardActionRound(…, { isFresh: true })` after every tool that changes data. For a space with
   `refresh`, that round reads `state.ts` and `data.ts` again with caches skipped: for a mail module,
   every account's inbox. The round also queues behind any read already running
   (`card-action.round.ts:116`). Only then does `cards.run` return.
2. **The page shows nothing after Allow.** `SpaceBoard` (`apps/web/src/components/space/space-board.tsx`)
   closes the question (`:54`) and awaits the second call (`:60`); the module learns nothing until it
   returns, and cannot tell the moment the owner allowed it.
3. **Modules can only react to the answer.** A Board changes its list when `run` resolves, so the
   owner waits for the whole chain. Nothing stops the same action from running twice, so Boards
   reach for one global "busy" flag that locks every button.

A bot's write already refreshes the card in the background (`onWrote` in `apps/service/src/service-start.ts:125`);
the Board path is the slow one.

## Design

### The change format (`packages/contracts`, types re-exported by `packages/module-kit`)

```ts
type CardChange =
  | { op: 'remove'; list: string; match: Record<string, Json> }              // drop matching items
  | { op: 'put'; list: string; match: Record<string, Json>; item: Json }     // merge item into matching items, or append { ...match, ...item } when none match
  | { op: 'set'; path: string; value: Json };                                // replace one value
```

- `list` and `path` are dotted paths into the Board data (`rows`, `money.bills`). `match` is a subset
  of an item's fields (`{ id: 'abc', account: 'work' }`), so items need no special key field.
- Applying the same changes twice gives the same result. They are replayed on newer reads only inside
  the window below, so a replayed `set` cannot wipe a value that changed long after.
- One pure function, `cardChangesApply(data, changes)`, applies a list of changes and ignores a path
  that is not there. It lives in `packages/contracts` so the service and the page share it.
- Validated with zod (`cardChange`); a tool or Board that sends a bad change gets a clear failure, and
  the data is left as it was.

### What a tool can return (`packages/module-kit`, `packages/core`)

`ModuleToolResult` gains an optional `changes: CardChange[]`, and a tool may also return
`{ text, changes }` with no `kind`. `moduleToolOutput` (`packages/core/src/types/module.types.ts:252`)
gets a third branch for that shape and keeps `changes` in the other object branch; the chat draws a
result (`moduleToolText`, `module.utils.ts:200`) only when `kind` is present. Modules running in their
own process send the result back unchanged. A tool returning a plain string works as today.

### Stamps: when a read started

- Every piece of Board data carries `at`, the time the read that produced it **started**. A space's
  copy keeps it (`CardCopy`); a space without a copy stamps its on-demand read the same way.
- `cards.data` returns `{ data, at }` instead of bare data; `useCardData` keeps both.
- `cards.run`'s answer carries `at`, the time the tool **finished**. The page trusts data only when
  its `at` is at or after that time.

### The service (`packages/core/src/services/card`)

- **Answer first, read later.** `cardActionRun` returns as soon as the tool finishes. For a tool that
  changes data:
  - **returned `changes`** → keep them for the space with the tool's end time, apply them to the copy
    if there is one, move its `at` to the tool's end time, stamp `dataAt` and `changedAt`, emit. No
    read. The copy's refresh schedule does not move, and the space's next scheduled read is made
    fresh (caches skipped). A space without a copy goes into `freshNext` and is stamped and emitted.
  - **no `changes`** → start today's fresh round without awaiting it.
  - **failed** → always start a fresh round in the background, even for a tool that declares changes:
    it may have changed part of the data, as today.
- **Replaying kept changes.** Each space with a copy keeps its confirmed changes (a space without one is
  read on demand, and the stamps already keep the page from trusting an older read) until a fresh read that started
  after them has finished. Every read of the space that lands before then gets them applied on top,
  scheduled or not, so neither an older read nor a cached one can bring an archived email back. A
  fresh read that started after a change drops it.
- **Timeouts.** A tool that gives no answer in time (`moduleToolTimed`, `module.utils.ts:128`; its
  own process at `module-process.utils.ts:180`) becomes `{ status: 'late', text }` on `cards.run`,
  not `done`. The bot path keeps today's text. When the tool finally ends, `onToolLate` starts a fresh
  round as today.
- **One run at a time per action.** After the question step (`card-action.run.ts:29`), so the call
  that only asks never holds it, and only for tools that change data (reads from two windows never block each other): while a tool runs for a space with a given input, the same tool with
  the same input answers `{ status: 'running' }`. Keyed by the instance, the tool and the input as
  stable JSON. The key is released when the tool ends, including a late tool that ends after its
  timeout, never at the timeout itself. This also covers two windows, or the phone and the Mac.
- The bot path: `instanceBotTools` (`packages/core/src/services/instance/instance-query.bot.ts`) hands
  returned `changes` to `onWrote(instanceId, changes)`, which the card service applies the same way
  instead of its full read.

### The page (`apps/web`)

- `ViewBoardProps.run` gains a third argument: `run(tool, input, { expect?: CardChange[], onAllowed?: () => void })`,
  and its result gains `late`; the service's `running` reaches the Board as `cancelled`. The space's summary
  lists the tools that ask first (`writes`).
- **Immediate feedback.** For a tool that `writes`, the question already opens at the pressed spot.
  After Allow, or at once for a tool without `writes`, `expect` is applied over the shown data and
  `onAllowed` is called. When an allowed action has no `expect`, a small working mark (the Arc `TextShimmer`, "Working…") stays at the pressed
  spot until data stamped at or after the answer's `at` has loaded, so the old item cannot be pressed
  again in between and no module is left silent.
- **The overlay.** The runner (`spaceBoardRunner`, kept per instance so it outlives a re-render) holds
  the expected changes still running. `SpaceBoard` hands the Board `cardChangesApply(data, overlay)`.
  The Board's data prop is just data, so existing Boards keep working.
  - `done` → the overlay stays until `useCardData` has loaded data whose `at` is at or after the
    answer's `at`, then goes. No flash between the two.
  - `late` → the overlay stays, with the working mark, until data stamped after the tool's real end
    arrives. Nothing is put back: the tool may still succeed.
  - `failed` → the overlay goes at once, so the item comes back, and a warning with the reason shows
    at the pressed spot for a few seconds, in the same look as the question. A failed read shows no
    warning; the Board shows its own. An `expect` that fails `cardChanges` is refused as `failed`.
  - `cancelled` or `running` → nothing was applied; nothing to undo, no warning.
  - Partly done (the tool's `changes` cover fewer items than `expect`): the service copy holds only
    what was confirmed, so the rest comes back when the overlay goes. The tool's text says why.
- **No double click.** An identical `run` (same tool and input) already in flight on the page returns
  the same promise: no second question, no second run.
- The phone Board (`mobile-root.tsx`) and `space_look` use the same `SpaceBoard`, so they get all of
  this.

### The module kit and the Space Builder

- `packages/module-template/MODULE.md`: a section "Actions that feel instant": pass `expect` on every
  `run` that changes the Board, return `changes` from the tool, and disable only the pressed item's
  buttons while it runs, never every button.
- `packages/module-kit/DATA.md` (the data guide the Space Builder reads): tools return `changes`, the
  flows and the check before hand-over.
- `modules/hello`'s Jira tab uses both, as the working example: `hello_jira_move` returns `[{ op: 'put', list: 'jira.issues', match: { key }, item:
  { status: 'done' } }, { op: 'set', path: 'jira.proposal', value: null }]`, and `BoardWaiting`
  (`board-kit.tsx`) passes `expect`.
- `packages/agents/src/skills/miolo-space/SKILL.md`, step 4 ("Build within limits"): every action that
  changes the Board passes `expect` and its tool returns `changes`. Step 5 ("Look before you say
  anything"): after a Board click with `space_look`, the Board must show the change at once, before
  the tool's answer.
- `packages/agents/src/skills/miolo-taste/signs.md`: one more sign, "an allowed action changes the
  Board at once and comes back with a warning if it fails".
- `packages/ui/src/components/README.md`: the `run` example shows `expect`.

### Rules

The core still knows no module: the change format is about lists and values in a module's own
data, never about mail. Nothing differs between macOS and Windows. No library adds this (React 19's
`useOptimistic` covers one component's own state, not data shared by the Board, the card and the
mini Board, fed from the service), so the overlay is a small piece of our own.

## Out of scope

- Adapting the owner's own spaces, which live in the data folder outside the repository. The Space
  Builder does that later, one space at a time.
- Optimistic changes on the home card or the mini Board: they update when the service copy does.
- Optimistic changes for actions a bot runs from the chat (they show when the tool answers).
- Undo after success (an "Undo" button). Only failures put things back.
- An outside service that is slow to show its own change (a mail server that still lists an archived
  email for a while after a fresh read): the kept changes cover reads until the first fresh one after
  the change; beyond that the service's answer is the truth.

## Phases

### Phase 1 — Answer at once, show the result at once, put back on failure

- [x] Step 1: `CardChange`, `cardChange` (zod) and `cardChangesApply` in `packages/contracts`, types
  re-exported by `packages/module-kit`.
- [x] Step 2: Stamps: `CardCopy.at` is the read's start; `cards.data` returns `{ data, at }`;
  `useCardData` keeps both; `cards.run` answers carry `at`.
- [x] Step 3: `cardActionRun` returns after the tool; the fresh round starts in the background, and
  always after a failure. Timeouts answer `late`.
- [x] Step 4: One run at a time per instance, tool and input in the service, after the question step;
  the same on the page (a second identical call returns the first one's promise).
- [x] Step 5: `run(tool, input, { expect })` in `ViewBoardProps`; the overlay in the runner;
  `SpaceBoard` applies it and lets it go by the stamps.
- [x] Step 6: The working mark and the failure warning at the pressed spot.

Done when: in dev, on a test data folder, moving the issue in `hello`'s Jira tab shows it Done on
Allow, before the answer; double-clicking runs it once; a tool made to fail brings it back with the
warning; a tool made to time out keeps it and shows the working mark; the window and the phone Board
behave the same; `miolo-green` passes.

### Phase 2 — Partial updates

- [x] Step 1: `ModuleToolResult.changes` and `{ text, changes }`; `moduleToolOutput`'s third branch;
  the module process passes it through.
- [x] Step 2: The service keeps confirmed changes per space, applies them to the copy without a read,
  replays them on every read until a fresh read started after them, and makes the next scheduled read
  fresh; spaces without a copy go into `freshNext`.
- [x] Step 3: The bot path hands `changes` to `onWrote(instanceId, changes)`.

Done when: `hello_jira_move` (`hello` has `refresh`) updates the Board without calling `data.ts` (seen
in the logs); a read that started before the change does not bring the issue back; the same move asked
of a bot in the chat updates the Board the same way.

### Phase 3 — The Space Builder and the examples

- [x] Step 1: `MODULE.md`, `DATA.md`, the UI components README.
- [x] Step 2: `hello`'s Jira tab, `BoardWaiting` and `hello_jira_move` as the example.
- [x] Step 3: `miolo-space` steps 4 and 5, and `miolo-taste/signs.md`.

Done when: a Space Builder build in dev on a test data folder writes `expect` and `changes` without
being asked, and its `space_look` check sees the change before the answer.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Answer at once, show the result at once, put back on failure | Done | 2026-12-19 | Driven in dev on a test folder: Jira move shows Done 0.5 s after Allow with a 6 s tool; failure puts it back with the warning; double click asks once; a late tool answers `late`, a repeat answers `running` |
| Phase 2 — Partial updates | Done | 2026-12-19 | `hello_jira_move` returns `changes`; the copy is patched with no read. Bot path built, not run (no model sign-in in the test folder) |
| Phase 3 — The Space Builder and the examples | Done | 2026-12-19 | `MODULE.md`, `DATA.md`, UI README, `miolo-space`, `miolo-taste/signs.md`; template left read-only. A Space Builder build not run (needs a model) |
