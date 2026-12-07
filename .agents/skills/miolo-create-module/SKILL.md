---
name: miolo-create-module
description: Create a new Miolo module from the module template (packages/module-template) — ask what it should do, keep only the parts it needs, write its settings, card, Board, tools and suggested bots, run every check, and see its card in the window. Use when someone wants to make, start, scaffold or ship a module, a new card or space type, or "a module for X" (expenses, a calendar, a mailbox…), even if they never say the word module.
---

# Create a module

A module is a folder in `modules/`, beside `hello`, a tour of every part at work. Only `module.ts` is required; every
other part is on when its file exists. The core loads every folder in `modules/` at start and names
none of them, so a module may move to a repository of its own later without touching the core. The
person writing it should not need to know how the core works inside: they say what the module is
for, and this skill turns that into files.

Setup comes first. If `bun run service:check` fails or the window never opened on this computer,
run `miolo-setup` before going on.

## 1. Ask

Ask in one go, with a recommended answer for each, and wait:

1. **Id and name.** The id is lowercase kebab-case and never changes once spaces exist (it names
   their data); the name is what the card shows.
2. **What the card says.** The level (`calm`, `busy`, `needs-you`, `broken`) and one line of reason:
   what would make this card ask for attention?
3. **What the Board shows** when the card is opened, if anything.
4. **What bots can do** in a space of it: tools that read, and tools that change something (those ask
   the owner first).
5. **An outside account?** A service with a sign-in or an API key.
6. **Settings** each space needs (a folder, a URL, a key…). Two spaces of the same module can have
   different settings, so anything that differs per space is a setting, never a constant.

## 2. Copy and trim

Work on a branch: `git checkout -b feat/<id>-module`.

```sh
cp -R packages/module-template modules/<id>
rm modules/<id>/MODULE.md
rm -rf modules/<id>/node_modules
```

In `modules/<id>/package.json`, set `"name": "@miolo/module-<id>"`, then run `bun install` so the
workspace knows it. Delete the parts the answers did not ask for. The parts, and what each gives, are
in `packages/module-template/MODULE.md`; read it now. Keep `types.d.ts` when a `.module.css` file stays. Write
a `README.md` for the new module: what it does and which parts it has.

## 3. Write the parts

Read the types in `packages/module-kit/src/types/` before writing; they are the whole contract.
Follow the template's shape for each file, and keep its names prefixed by the module id (`expensesTotal`,
not `total`), so two modules never clash in a tool list.

- **`module.ts`**: `id`, `name`, `description`, `icon` (an emoji, or an inline SVG for a brand mark, shown when adding a space), `version: '0.0.1'`. `requires` only for a module it
  cannot work without; `single: true` only when two spaces of it make no sense.
- **`settings.ts`**: a zod object, each field with `.meta({ title })`; a key or password gets
  `secret: true`, so it is kept in the system's secret store and read with `secret('<field>')`.
- **`state.ts`**: returns `{ level, reason }` from the settings. It runs often: read local data, never
  call a slow service here.
- **`data.ts`**: what the card and Board read, as JSON. The slow work goes here.
- **`card.tsx`**: `GlassCard` from `@miolo/ui`, as in the template, with an emoji icon. What else a card,
  Board or mini Board may use is listed, with snippets, in `packages/ui/src/components/README.md`
  (the same catalogue the module-building bot reads).
- **`board.tsx`**: a component with its own `board.module.css`, using Arc's CSS variables
  (`var(--space-3)`, `var(--text-sm)`, …) instead of fixed values. No Tailwind. Parse `settings`
  with the module's own schema, as the template does. A row's button can call `ask(text)` (sends a request to the
  space's bot and opens its chat) or `run(tool, input)` (runs one of the module's tools as the owner).
  Slow data: keep the last answer per space and refresh it in the background, so the Board never waits.
- **`peek.tsx`**: optional, a mini Board under the card on the home screen, as in the template: two or three lines
  worth a glance, from the same `data` the Board gets. Keep it small; the Board is for the rest.
- **`tools.ts`**: each tool has `name` (`<id>_<verb>`), a `description` written for the bot, a zod
  `input`, and `run` returning text, or `{ kind, data, text }` for a result the chat draws with
  `results.tsx` (as the template's `template_greeting`). A tool that changes anything outside Miolo sets
  `writes: true` and an `ask(input)` line the owner reads before allowing it.
- **`bots.ts`**: one or two suggested bots (`name`, `face` with a `body` and `color` from
  `BOT_BODIES` and `BOT_COLORS` in `packages/contracts/src/types/bot.types.ts`, `instructions` that
  name the tools to use), a one-line `about` shown when the space is added, and optional `routines`
  (`name`, `prompt`, `cron`) created with the bot. Nothing is created unless the owner ticks the bot.
- **`notes.ts`**, **`signin.ts`** and **`choices.ts`**: only when asked for; follow their types in `module.types.ts`.

The template has no `data.ts`, `bots.ts`, `notes.ts`, `signin.ts` or `choices.ts`; `modules/hello` uses
each of them on made-up data, and is the example to read for those.

Values from outside (files, network, settings) are parsed with zod before use. Paths are built with
`node:path`, never with `/` or `\` by hand, so the module runs on macOS and Windows.

## 4. Run the checks, then the window

1. `bun run check` and `bun run lint` cover the new module like any other code in the repository;
   fix what they report. Run the whole gate (`miolo-green`) before a pull request.
2. Restart the service: quit the window and open it again (`cd apps/window && bunx electrobun dev`).
   The window page is built at start, so every change to `card.tsx` or `board.tsx` needs a restart.
3. If the service stops with an error, it names the file that failed (`Invalid bots.ts in …`); fix it
   and restart.

## 5. Check it works

Do these for real, in the window, and report each as done or failed:

- "+" (Add a space) lists the module; adding it puts the card on the home screen with its reason.
- Opening the card shows the Board.
- The space's settings (the space name in the window's bar) show every field; a saved secret is not
  shown back.
- "+" in the window's bar suggests the module's bot; create it, ask it something that needs a tool,
  and see the tool in the chat. A `writes` tool asks before it runs.
- With `MIOLO_DATA_DIR` set to an empty folder, the module still loads (nothing depends on this
  computer's data).

## 6. Rules

Check the module against these before calling it done; they are the ones a review would fail:

- **No imports from another module**, and from the rest of the repository only `@miolo/module-kit`,
  `@miolo/ui`, `@miolo/contracts`, `zod`, `react` and `lucide-react`. Nothing in `apps/` or
  `packages/` may name the new module.
- **A module change touches only `modules/<id>/`** (and `bun.lock`). When the module needs something
  the core lacks, stop: that is a separate core change, planned with `miolo-spec` and sent in its
  own pull request, written so it names no module.
- **Nothing personal**: no names, emails, hosts, paths or accounts in code or defaults. Those are
  settings, entered per computer.
- **macOS and Windows**: no platform-only API without the other system's counterpart.
- **English** everywhere: code, comments, UI text, tool descriptions and bot instructions.
- **Nothing left running.** Run `bun run dev:stop` in your own worktree (it stops everything run from that checkout, so never in the owner's main checkout while they use it); nothing you started may keep running. A mock server is a file under the checkout's `.local/mocks/`, run from there (never `bun -e`), so `dev:stop` finds it.

Report in three lines: what works, what it means, what the person does next (usually: open a pull
request with `miolo-commit-pr`).
