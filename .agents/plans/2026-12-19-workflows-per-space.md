# Workflows per space

Status: done · 2026-12-19

## TLDR

Every workflow gets a space it lives in. A new Workflows tab in each space's bar opens the list, canvas and run
history you already know from the home, showing only that space's workflows, so you can create, edit, pause, delete
and look back at runs without leaving the space. The Workflows button on the home keeps showing all of them.

## Decisions

Made with the owner on 2026-12-19:

- **A workflow has one owner space.** It is where the workflow lives and where it is edited, nothing more: its
  Bot boxes may still use bots from any space ("Rui" in Research researches, "Ana" in Google sends). A workflow
  shows in its own space's tab and in the home's global view, not in the other spaces whose bots it uses.
- **Existing workflows move to the space of their first bot:** the first Bot box reached from the Trigger, following
  the wires. A workflow with no Bot box, or whose first bot has no space, gets no space and stays in the global
  view only.
- **A Workflows tab in the space's bar,** beside Board, Web and Whiteboards. It opens the same list, canvas and
  history as the home's window, filtered to this space.
- **When a space is removed, its workflows stay, paused and without a space.** They move to the global view only,
  so nothing runs against bots that are gone and nothing is lost. Restoring the space from the trash does not give
  them back their space; the owner moves them by hand (see below).
- **Defaults taken without a separate answer** (change them in review):
  - the canvas head gets a space picker, in both views, so a workflow can be moved to another space or to none;
  - the home's global list shows each workflow's space beside its name; workflows with no space say "No space";
  - a workflow a bot creates with `workflow_create` belongs to that bot's space (none for a bot without a space);
  - the home's own window (the space-less bots' window) has no Workflows tab: the home button already shows all;
  - inside a space the list is a picker above the canvas, not the 230 px column the home's window has: a space's
    pane can be 360 px wide beside the chat, and a space holds few workflows.
- **Review by a second model (Astra), 2026-12-19:** no architecture break; its fixes are folded into Design and
  Phases below (safe upgrade, a paused workflow never starting from queued events, removal that cannot leave
  workflows running, edits kept when the tab is left, the narrow pane).

No Orbs equivalent: Orbs has no workflows. The first version of workflows (`2026-11-21-workflows.md`) took the canvas
idea from OpenBot, which keeps them global; this change adds nothing from OpenBot.

## Problem

Workflows live only behind the Workflows button on the home. A workflow that sorts mail for the Google space is
built, paused and checked from the home, away from the space it serves, and the list mixes every space's workflows
together. The owner wants to manage a space's workflows from inside that space, as they already do with its
Board, its bots and their routines.

## Design

All in the core: `packages/contracts`, `packages/core`, `apps/service`, `apps/web`. No module is involved; a space
is a core idea and the core still knows nothing of what a space does.

### Data

- `workflowFields` (`packages/contracts/src/types/workflow.types.ts`) gains
  `instanceId: z.string().min(1).nullable()` — the owner space, `null` for none. `workflowSaveInput` inherits it,
  so the window sends it on every save, and saving keeps whatever owner the draft carries.
- **Stored workflows must not be lost on the first read.** `workflowStored` (`packages/core/src/types/workflow.types.ts`)
  parses the whole file with `.catch({ workflows: [] })`; one bad row empties the list. So reading old rows is kept
  apart from the typed reader (`workflowReadAll` in `workflow.utils.ts`): the stored schema reads `instanceId` with
  `.optional().catch(undefined)`, and any owner that is missing, empty or `BOT_NO_SPACE` becomes `null` before the
  typed `workflow` schema ever sees it. An owner that names a space that is gone is left to `release` (below), which
  also pauses the workflow.
- **One-time fill on start:** `workflowActionStart` finds stored workflows whose `instanceId` is `undefined` and sets
  it to the space of their first bot: the Bot box with a bot nearest the Trigger along the wires (breadth-first,
  ties broken by the order of `edges`, each box visited once so loops end). The result goes through the same
  normalising as above (`null` when there is no such box, or its space is empty, `BOT_NO_SPACE` or gone). Every row
  is parsed by the typed schema before the file is written once.
- **Owner check on save:** `workflowActionSave` refuses an `instanceId` that is not a space that exists
  (`BOT_NO_SPACE` included), with the same kind of error the canvas already shows.

### Service

- **The workflow service learns which spaces exist** through one more param, `spaceIds: () => string[]`, bound in
  `apps/service/src/service-start.ts` to the configured spaces (without `BOT_NO_SPACE`). It is used by the owner
  check on save, the upgrade fill and `release` below.
- **Space removed:** a new `workflows.actions.release()` sets `instanceId: null` and `isEnabled: false` on every
  workflow whose owner is no longer in `spaceIds()`, saves them (through `workflowActionSave`, which clears their
  schedules). It runs in two places, so a removal that fails half-way cannot leave a
  workflow running for a space that is gone:
  - in the `instances.remove` handler (`packages/core/src/rpc/rpc.instances.ts`), in a `finally` around
    `instances.actions.remove`, because `instanceActionRemove` drops the space from the config before its slower,
    fallible trash move and log (`instance-action.remove.ts`); `release` acts only if the space is really gone;
  - in `workflowActionStart`, before any schedule is armed, which also catches a service that stopped mid-removal.
  A run already going is left to finish or fail on its own.
- **A paused workflow never starts from a queued event.** Today `eventDrain` (`packages/core/src/services/event/event.utils.ts`)
  starts queued events with no `isEnabled` check, and `runEvent` (`workflow.service.ts`) checks only that the boxes are
  filled. `runEvent` also returns early when the workflow is paused, and `eventDrain` drops the whole queue of a paused
  workflow on its next tick, so a paused workflow, released or not, never runs an event queued before it was paused. This
  is a gap today, for any paused workflow; it matters more now that removal pauses workflows.
- **Bot tools** (`workflow-query.tools.ts`): `later.workflowTools` becomes `(instanceId: string) => BotTool[]` (its type
  in `apps/service/src/types/service.types.ts`, its binding in `service-start.ts`), and `serviceBotFind` in
  `apps/service/src/service-tools.ts` passes the calling bot's `target.instanceId`, so:
  - `workflow_create` saves with that space as owner (`null` for `BOT_NO_SPACE`); its reply names that space's
    Workflows tab and the home's button, or only the home's button for a bot without a space;
  - `workflow_list` adds each workflow's `spaceId` to its summary (`workflowToolSummary`);
  - `workflow_update` passes the current `instanceId` through in its save payload; bots do not move workflows
    between spaces.
- No new RPC: `workflows.list` already returns everything and the window filters by `instanceId`.

### Window

- **Split the window from its content.** `workflow-window.tsx` today is a `Dialog` holding the list, the canvas and the
  run history. Its body moves into a `WorkflowPanel` (`workflow-panel.tsx`) that takes
  `instanceId: string | null | undefined` (`undefined` = every space, the global view) and:
  - lists only the workflows whose `instanceId` matches, when one is given;
  - creates new workflows with that `instanceId` (`workflowBlank` gains the parameter; the global view creates them
    with no space);
  - shows the space picker in the canvas head (`workflow-head.tsx`), listing the spaces from `instances` without the
    synthetic `BOT_NO_SPACE` card (`card-query.list.ts`), plus "No space"; the Bot box's own bot picker still offers
    the space-less bots;
  - **saves pending edits when it unmounts.** Today the 600 ms autosave is cancelled on unmount and only the dialog's
    close flushes it (`workflow-window.tsx`); a tab switch or closing the space would lose the last edit. The panel
    flushes on unmount, so both the dialog and the space pane keep them;
  - after a move to another space succeeds in a space's tab, the workflow leaves that list: the panel clears the
    canvas and history, and opens the next workflow of this space, if any.
  `WorkflowWindow` keeps the dialog and renders `WorkflowPanel` with `instanceId` undefined.
- **Narrow pane:** in a space the list is a picker above the canvas (the same native select the runs picker uses,
  with a "New workflow" button beside it), not the 230 px column of `workflow.module.css`, so the canvas still has
  room in a 360 px pane beside the chat. There the canvas head and the box bar wrap onto more lines; the home's
  dialog keeps its column and its one-line head.
- **Global list:** `WorkflowHeadList` shows the space's label (or "No space") beside each workflow's name, in the
  global view only.
- **Space tab:** `'workflows'` joins `SpacePane`, `SPACE_TABS` and `SPACE_PANE_TITLES` (`apps/web/src/types/space.types.ts`);
  `space-bar.tsx` adds `tool('workflows', 'Workflows', Workflow)` after Whiteboards, hidden when the window is the
  home's (`instance.id === BOT_NO_SPACE`). `space-window.tsx` renders `WorkflowPanel` with the space's id in that pane.
  Polling (`WORKFLOW_POLL_MS`) runs only while the pane is shown, as it does while the dialog is open. Reopening a
  space brings the tab back: `spaceLast.pane` (`space.types.ts`) and `spaceLastSave` (`space.utils.ts`) accept
  `workflows` like the other tabs.
- Pause, delete and history are the ones the canvas already has (the on/off switch, the delete button, the runs
  picker with the last `WORKFLOW_RUNS_KEPT` runs); nothing new is built for them.

### macOS and Windows

Nothing differs: no files, paths or system APIs are added.

## Out of scope

- Showing a workflow in the other spaces whose bots it uses.
- Giving workflows back their space when a removed space is restored from the trash.
- Workflows travelling with a space's export (`2026-11-28-space-export-import.md`).
- A bot tool to delete a workflow or move it between spaces.
- A count of waiting approvals on the space's tab; they keep showing in the Bots panel and on the home button.
- The phone (`apps/web/src/components/mobile`).

## Phases

### Phase 1 — Owner space in the service

- [x] Step 1: add `instanceId` to `workflowFields`; read old rows apart from the typed reader, normalising any bad
  owner to `null`; give the service `spaceIds()`; refuse unknown owners on save.
- [x] Step 2: fill missing `instanceId` once in `workflowActionStart` (nearest bot from the Trigger, breadth-first),
  validate every row, then write.
- [x] Step 3: add `workflows.actions.release()`; call it in a `finally` in the `instances.remove` handler and in
  `workflowActionStart` before schedules are armed.
- [x] Step 4: `runEvent` skips paused workflows; `eventDrain` drops the queue of a paused workflow.
- [x] Step 5: pass the bot's `instanceId` into the workflow tools; `workflow_create` sets the owner and names the
  right place in its reply, `workflow_list` returns it, `workflow_update` keeps it.
- [x] Step 6: `workflowBlank` creates new workflows with `instanceId: null`; existing drafts keep the owner they were
  loaded with, so the home's window never detaches a migrated workflow.

Done when: the service starts on a copy of the test data folder (`Miolo-test`, never the live one) whose
`workflows.json` has old rows, including one whose first Bot box has an empty space and one with a loop, and every
row gets the first bot's space or `null` with nothing lost; saving one of them from the home's window keeps its
space; removing a space in that copy leaves its workflows paused with no space, also after a restart; a workflow
paused with an event queued does not start; a bot in a space creating a workflow through `workflow_create` saves it
with that space. The full `miolo-green` gate passes.

### Phase 2 — The Workflows tab in a space

- [x] Step 1: move the dialog's body into `WorkflowPanel` with the `instanceId` filter and a flush on unmount;
  `WorkflowWindow` wraps it.
- [x] Step 2: new workflows take the panel's `instanceId`; add the space picker to the canvas head (no
  `BOT_NO_SPACE`); clear the canvas after a move out of the space.
- [x] Step 3: show the space beside each name in the global list.
- [x] Step 4: add the `workflows` tab to the space bar, the window and the saved last tab; render the panel with the
  list as a picker; hide the tab on the home's window.

Done when: driven in a Paseo browser tab on the dev service URL with the test data folder: inside a space, with the
chat open and the pane at its narrowest, create a workflow, edit a box, pause it, run it and pick an older run from
the history, then delete it; edit a box and switch tab at once, and the edit is still there when you come back;
closing and reopening the space brings back the Workflows tab; the home's button still lists every workflow with its
space; moving a workflow to another space with the picker makes it leave one tab and appear in the other. The full
`miolo-green` gate passes.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Owner space in the service | Done | 2026-12-19 | Proven on a copy of Miolo-test in /tmp (no sign-in): 9 old rows filled (empty space, loop, branch, no bots, loose bot); window-style save keeps the space; unknown or `~` owner refused; removing `hello-2` and a half-done removal plus restart both pause and detach; tools and event drain run directly against the code (no model call). The workflow and event set-up moved to `apps/service/src/service-workflows.ts` to keep `service-start.ts` under its 400-line limit. |
| Phase 2 — The Workflows tab in a space | Done | 2026-12-19 | Driven in a Paseo browser tab on the dev service (test copy in /tmp): created, renamed then switched tab at once (kept), paused, ran (fails: no sign-in in the copy) and picked an older run, deleted, moved Loop test from Hello to Google (left one tab, appeared in the other), reopened the space with the tab back, home lists every space; pane at 360 px beside Rui's chat. `spaceAskOwn` moved beside `spaceAskOther` in `space.utils.ts` to keep `space-window.tsx` under 400 lines. |
