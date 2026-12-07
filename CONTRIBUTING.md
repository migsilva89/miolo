# Contributing

Thanks for taking an interest. This page is here so that time spent on a contribution is not wasted.

## What Miolo is, and is not

Miolo is a desktop app for macOS and Windows built as a small core and modules. The core runs spaces, bots,
tools, routines and the brain; everything about a domain (mail, machines, money, a calendar) is a module.

That split decides what gets merged:

- **The core knows no module.** A change that teaches `apps/` or `packages/` about one domain will be
  declined however good it is. It belongs in a module.
- **Most ideas are a module.** A module can live in a folder or repository of its own and needs no change
  here. Start one with `packages/module-template`; `modules/hello` is a tour of what a space can do.
- **It must run on macOS and Windows.** No macOS-only API without a Windows counterpart.

Miolo is early. Things change between versions, and the design in `.agents/references/architecture.md`
is the reference for any structural change.

## Reporting a bug

Open an issue with the bug form. It asks for what happened and what you expected, the steps, the Miolo
version (Settings → About, or the update pill on the home bar) and your system.

## Suggesting a feature

Open an issue describing the problem before writing code. For anything that touches the core or more than
one module, the maintainers will ask for a short plan first, so nobody builds something that cannot be
merged.

## Setting up

You need [Bun](https://bun.sh) 1.4.2.

```sh
git clone <this repository> && cd miolo
bun install
cd apps/window && bunx electrobun prepare && cd ../..
bun run service        # the service, on its own
```

`.agents/skills/miolo-setup/SKILL.md` has the full setup for both systems, including the window.

Before opening a pull request, every check must pass:

```sh
bun run check          # TypeScript
bun run lint           # Oxlint
bun run lint:dead      # unused files, exports and dependencies
bun run lint:cycles    # no import cycles
bun run service:check  # the service starts, adds a module and keeps its settings
```

`.agents/references/quality-gate.md` says what each one proves.

## Pull requests

- One change per pull request.
- Explain the why in the description; the what is in the diff.
- Follow nearby code. No compatibility shims or speculative abstractions.
- Styling is CSS modules with the tokens in `packages/ui/src/styles.css`. No Tailwind.
- Everything in the repository is written in English: code, comments, docs, commit messages, UI copy.
- Nothing personal: no names, accounts, paths, hosts or keys of one person or one company.
- Code copied from another project needs a compatible licence and its notice in `THIRD_PARTY_NOTICES.md`. Never copy from a project whose licence forbids it.

Pull requests are merged by the maintainers once the checks pass and one of them has approved. Nobody
pushes to `main` directly.

## Coding agents

The repository carries its own rules and skills for coding agents in `.agents/` (linked as `AGENTS.md`,
`CLAUDE.md` and `.claude/skills/`). If you work with one, it will pick them up. The same rules apply to
what it writes.

## Licence

Miolo is MIT. By contributing you agree that your contribution is released under the same licence.
