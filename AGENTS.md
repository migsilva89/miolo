# Miolo

A desktop app (macOS and Windows) built as a small **core** and **modules**. Every card on the home
screen (a space) is an instance of a module; a module takes only the parts it needs — settings, a
state, data, a card, a Board, tools for bots, notes for the brain, a sign-in, suggested bots. Bots,
their routines and their memory belong to the core. "Miolo" is Portuguese for both "brains" and "the core".

Status: early. The core runs: spaces, bots, tools, routines and the brain. Modules are written against
`packages/module-kit` (and `packages/ui` for their card and Board); new modules start from `packages/module-template`, and `modules/hello` is a tour of what a space can do.

## Read first

- `.agents/references/architecture.md` — the design. Read it before any structural change.
- `docs/miolo-in-pictures.html` — the same design, illustrated, for humans.
- `.agents/references/quality-gate.md` — what "green" means: the checks and the review rules.
- `.agents/plans/` — specs, one per feature, written with `miolo-spec`.

## Layout

```
apps/window/      the window (Electrobun): finds or starts the service and opens its page
apps/web/         the page the window draws (React, CSS modules); bundled and served by the service
apps/service/     the always-running service (Bun): data, agents, routines
packages/         core, agents, contracts (the window–service API), errors, module-kit, ui
modules/          official modules, and "hello", a tour of Miolo on made-up data (they may move to their own repository later)
scripts/          the service check
docs/             illustrated pages of the design, for humans
references/       your own read-only checkouts of other projects, for reading (gitignored)
.agents/          rules, references, skills and orchestrator configs; the source of truth
.github/          the Windows CI
```

`CLAUDE.md`, `.claude/skills/` and an orchestrator's config at the root are links made by `bun run agents:sync`; never edit them.

## Rules

- **The core knows no module.** Nothing in `apps/` or `packages/` mentions mail, machines, links,
  Jira or any other domain. If the core needs to know about a module, the design is wrong.
- **Modules never import each other.** A module's data is its own; other modules reach it only through
  its tools (and, once they exist, events and named slots). A part of a module is on when its file
  exists; only `module.ts` is required.
- **Nothing personal in the core or in shared modules.** No names, accounts, paths, hosts or rules of
  one person or one company. Those live in settings or in a custom module.
- **Work data never enters this repository.** Code here is generic; data, keys and accounts stay in
  each computer's settings.
- **Nothing imports from outside.** Miolo builds on other open-source projects; what it takes from one is brought
  into this repository and adapted, only when that project's licence allows it, with its notice in
  `THIRD_PARTY_NOTICES.md`. Nothing may import from `references/` or from a path outside this repository.
- **Runtime:** Bun everywhere, Electrobun for the window, TypeScript throughout. Must run on macOS
  and Windows: no macOS-only API without a Windows counterpart.
- Follow nearby code. Keep changes direct; no compatibility shims or speculative abstractions. Prefer
  library features (pi, Electrobun, Bun) to custom infrastructure.
- **Styling: CSS modules with Arc's tokens, no Tailwind.** Each component has its own
  `<name>.module.css` and uses Arc's CSS variables (`packages/ui/src/styles.css`). A module outside this
  repository styles itself the same way, with no extra build step.
- Everything in the repository is written in English: code, comments, docs, commit messages, UI copy.
- Commit or push only when the owner asks. Branch names in English kebab-case.
- Add tests only when the owner asks.

## Skills

In `.agents/skills/`, linked into `.claude/skills/`:

- `miolo-spec` — plan a feature before code; the owner reviews it.
- `miolo-implement` — build an approved spec phase by phase.
- `miolo-green` — run and repair every check before a commit or handoff.
- `miolo-review` — simplify, review against the rules, find what a change breaks.
- `miolo-root-cause` — prove a bug's cause before fixing it.
- `miolo-commit-pr` — commit, push and open a PR, only when the owner asks.
- `miolo-create-skill` — add or change one of these skills.
- `miolo-setup` — set up a macOS or Windows computer for Miolo.
- `miolo-create-module` — make a new module from the module template, in a folder of its own, and load it.

Skills for agents, routines, porting from a reference and guarding the UI come when the core needs them.

### If you are contributing

Skills start on their own when a request matches them, but not always. Call these by name, in this
order:

1. `/miolo-setup` — once, on a new computer.
2. `/miolo-spec` — describe what you want; the plan is reviewed before any code.
3. `/miolo-implement` — build the approved plan.
4. `/miolo-green` — every check must pass before a pull request.
5. `/miolo-commit-pr` — commit and open the pull request.

For a new card or space type, use `/miolo-create-module` instead of steps 2 and 3. For a bug, start
with `/miolo-root-cause`. Where a skill says "the owner asks", the person running the session is the
one who asks.

## Agent guidance

`.agents/` is the source of truth. After changing it, run `bun run agents:sync`, which links
`CLAUDE.md` to this file and `.agents/skills` into `.claude/skills`.
